import { Router } from 'express';
import { ACCOUNT_CONFIG as config } from '../config/accounts.js';
import { createAttemptLimiter } from '../auth/attempt-limiter.js';
import { hashPassword, passwordMatches } from '../auth/passwords.js';
import * as queries from '../auth/queries.js';
import { hashToken, newToken } from '../auth/tokens.js';
import { checkEmail, checkNewPassword, checkUsername, isEmail, normaliseEmail, normaliseUsername } from '../auth/validation.js';
import { AppError, describeError } from '../middleware/errors.js';

export const SESSION_COOKIE = 'pawket_session';
const WRONG_LOGIN = "That username and password don't match. Please try again.";
const RESET_SENT = "If this email is registered, we've sent a link. Check your spam folder too.";
const TOO_MANY = 'Too many tries. Please wait 15 minutes, then try again.';

const publicAccount = ({ username, email, role }) => ({ username, email, role });

function readSessionToken(req) {
  const pair = (req.headers.cookie ?? '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  return pair?.slice(SESSION_COOKIE.length + 1) || null;
}

function explainClash(error) {
  const column = queries.clashingColumn(error);
  if (column === 'username') return new AppError(409, 'That username is taken. Please choose another.');
  if (column === 'email') return new AppError(409, 'That email is already used by an account.');
  return error;
}

// Registration, login, sessions and the account page: docs/member2-plan.md, sections 1 and 6.
// `now` returns milliseconds. `background` receives work that carries on after the response.
export function createAccounts({ db, mailer, appUrl, secureCookies = true, now = Date.now, background = () => {} }) {
  const seconds = () => Math.floor(now() / 1000);
  const after = (extra) => new Date((seconds() + extra) * 1000);
  const passwordTries = createAttemptLimiter({ ...config.loginLimit, now: seconds });
  const resetRequests = createAttemptLimiter({ ...config.resetLimit, now: seconds });
  const cookieOptions = { httpOnly: true, secure: secureCookies, sameSite: 'strict', path: '/' };

  // The login check for every private route. Sets req.user to { id, username, role }.
  async function requireUser(req, res, next) {
    const token = readSessionToken(req);
    const session = token && (await queries.findSession(db, hashToken(token), after(0)));
    if (!session) throw new AppError(401, 'Please log in first.');

    const expiresAt = after(config.sessionSeconds);
    if (expiresAt - session.expiresAt >= config.sessionRefreshSeconds * 1000) {
      await queries.extendSession(db, session.id, expiresAt);
    }
    req.user = session.user;
    req.sessionId = session.id;
    next();
  }

  // Asks for the password again before a sensitive change, with the same limit as logging in.
  async function confirmPassword(req) {
    const key = `account:${req.user.id}|${req.ip}`;
    if (!passwordTries.take(key)) throw new AppError(429, TOO_MANY);
    const user = await queries.findUserById(db, req.user.id);
    if (!await passwordMatches(req.body?.currentPassword, user?.passwordHash)) {
      throw new AppError(400, "Your current password isn't right. Nothing was changed.");
    }
    passwordTries.reset(key);
    return user;
  }

  async function sendResetLink(email) {
    const user = await queries.findUserByEmail(db, email);
    if (!user) return;
    const token = newToken();
    await queries.replaceResetToken(db, {
      userId: user.id, tokenHash: hashToken(token), createdAt: after(0), expiresAt: after(config.resetLinkSeconds),
    });
    // After the "#" the token stays in the browser, so it never appears in server logs.
    const link = `${appUrl}/reset-password#token=${token}`;
    await mailer.sendResetLink({ to: user.email, link, minutes: config.resetLinkSeconds / 60 });
  }

  const authRouter = Router();

  authRouter.post('/register', async (req, res) => {
    // The role is never read from the request: registering always creates a player.
    const username = checkUsername(req.body?.username);
    const email = checkEmail(req.body?.email);
    const passwordHash = await hashPassword(checkNewPassword(req.body?.password));
    try {
      const user = await queries.createUser(db, { username, email, passwordHash, role: 'player', createdAt: after(0) });
      res.status(201).json(publicAccount(user));
    } catch (error) {
      throw explainClash(error);
    }
  });

  authRouter.post('/login', async (req, res) => {
    const username = normaliseUsername(req.body?.username).slice(0, 100);
    const key = `login:${username}|${req.ip}`;
    if (!passwordTries.take(key)) throw new AppError(429, TOO_MANY);

    const user = await queries.findUserByUsername(db, username);
    if (!await passwordMatches(req.body?.password, user?.passwordHash)) throw new AppError(401, WRONG_LOGIN);
    passwordTries.reset(key);

    const oldToken = readSessionToken(req);
    const token = newToken();
    const session = { userId: user.id, tokenHash: hashToken(token), createdAt: after(0), expiresAt: after(config.sessionSeconds) };
    await queries.createSession(db, session, oldToken && hashToken(oldToken));
    res.cookie(SESSION_COOKIE, token, cookieOptions).json(publicAccount(user));
  });

  authRouter.post('/logout', async (req, res) => {
    const token = readSessionToken(req);
    if (token) await queries.deleteSession(db, hashToken(token));
    res.clearCookie(SESSION_COOKIE, cookieOptions).status(204).end();
  });

  authRouter.post('/forgot-password', (req, res) => {
    const email = normaliseEmail(req.body?.email);
    // The answer goes out before any lookup, so its text and timing are always the same.
    res.json({ message: RESET_SENT });
    if (isEmail(email) && resetRequests.take(`email:${email}`, `ip:${req.ip}`)) {
      background(sendResetLink(email).catch((error) => console.error('Reset email failed:', describeError(error))));
    }
  });

  authRouter.post('/reset-password', async (req, res) => {
    const badLink = new AppError(400, 'This link has expired or was already used. Please ask for a new one.');
    const { token, password } = req.body ?? {};
    checkNewPassword(password);
    if (typeof token !== 'string') throw badLink;
    const tokenHash = hashToken(token);
    if (!await queries.resetTokenWorks(db, tokenHash, after(0))) throw badLink;
    const passwordHash = await hashPassword(password);
    if (!await queries.usePasswordReset(db, { tokenHash, passwordHash, time: after(0) })) throw badLink;
    res.json({ message: 'Your password is changed. You can log in now.' });
  });

  const accountRouter = Router();
  accountRouter.use(requireUser);

  accountRouter.get('/', async (req, res) => {
    res.json(publicAccount(await queries.findUserById(db, req.user.id)));
  });

  accountRouter.put('/', async (req, res) => {
    const { email, newPassword } = req.body ?? {};
    const values = {};
    if (email !== undefined) values.email = checkEmail(email);
    if (newPassword !== undefined) checkNewPassword(newPassword);
    if (email === undefined && newPassword === undefined) throw new AppError(400, 'There is nothing to change.');
    await confirmPassword(req);
    if (newPassword !== undefined) values.passwordHash = await hashPassword(newPassword);
    try {
      await queries.updateUser(db, req.user.id, values, { keepSessionId: req.sessionId, time: after(0) });
    } catch (error) {
      throw explainClash(error);
    }
    res.json(publicAccount(await queries.findUserById(db, req.user.id)));
  });

  accountRouter.delete('/', async (req, res) => {
    await confirmPassword(req);
    await queries.deleteUser(db, req.user.id);
    res.clearCookie(SESSION_COOKIE, cookieOptions).status(204).end();
  });

  return { authRouter, accountRouter, requireUser };
}
