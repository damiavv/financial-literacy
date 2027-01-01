import request from 'supertest';
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { createBrevoMailer, createMailer } from '../src/auth/mailer.js';
import * as tables from '../src/db/schema.js';
import { SESSION_COOKIE } from '../src/routes/accounts.js';
import { createTestDatabase } from './helpers.js';

const ALI = { username: 'Ali_1', email: 'Ali@example.com', password: 'tiger-stripes' };
let world;

// The real app on a real database, with emails kept in a list and a clock the test can move.
async function createWorld({ mailer } = {}) {
  const { db, close } = await createTestDatabase();
  const made = { db, close, emails: [], time: Date.now(), pending: [] };
  made.app = createApp({
    db,
    trustProxyHops: 1,
    clientBuild: 'no-build-here',
    accounts: {
      appUrl: 'https://pawket.test',
      mailer: mailer ?? { sendResetLink: async (email) => made.emails.push(email) },
      now: () => made.time,
      background: (work) => made.pending.push(work),
    },
  });
  made.settle = () => Promise.all(made.pending);
  made.wait = (seconds) => { made.time += seconds * 1000; };
  return made;
}

beforeEach(async () => { world = await createWorld(); });
afterEach(() => { world.close(); vi.restoreAllMocks(); });

const post = (path, body, ip = '10.0.0.1') => request(world.app).post(`/api${path}`).set('X-Forwarded-For', ip).send(body);
const register = (values = {}) => post('/auth/register', { ...ALI, ...values });
const login = (values = {}, ip) => post('/auth/login', { username: ALI.username, password: ALI.password, ...values }, ip);
const cookieOf = (response) => response.headers['set-cookie'][0].split(';')[0];
const account = (cookie, method = 'get') => request(world.app)[method]('/api/account').set('Cookie', cookie);
async function loggedIn() { await register(); return cookieOf(await login()); }
async function askForLink(email = ALI.email, ip) {
  const response = await post('/auth/forgot-password', { email }, ip);
  await world.settle();
  return response;
}
const tokenIn = ({ link }) => link.split('#token=')[1];

describe('registration', () => {
  it('creates a player, even if the request asks for admin', async () => {
    const response = await register({ role: 'admin' });
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ username: 'ali_1', email: 'ali@example.com', role: 'player' });
  });

  it('stores a bcrypt hash of cost 10 or higher, not the password', async () => {
    await register();
    const [user] = await world.db.select().from(tables.users);
    expect(Number(/^\$2[aby]\$(\d\d)\$/.exec(user.passwordHash)[1])).toBeGreaterThanOrEqual(10);
  });

  it('counts password length in bytes: 72 is allowed, 73 is not', async () => {
    expect((await register({ password: 'é'.repeat(36) })).status).toBe(201);
    expect((await register({ username: 'other', email: 'o@example.com', password: `${'é'.repeat(36)}a` })).status).toBe(400);
  });

  it.each([
    ['short password', { password: 'short' }], ['missing password', { password: undefined }],
    ['bad username', { username: '<b>hi</b>' }], ['bad email', { email: 'nope' }], ['wrong types', { username: { a: 1 } }],
  ])('rejects a %s', async (name, values) => {
    expect((await register(values)).status).toBe(400);
  });

  it('rejects a used username or email in any letter case', async () => {
    await register();
    const sameEmail = await register({ username: 'someone', email: 'ALI@EXAMPLE.COM' });
    const sameName = await register({ username: 'ALI_1', email: 'new@example.com' });
    expect([sameEmail.status, sameName.status]).toEqual([409, 409]);
    expect(sameEmail.body.error).toMatch(/email/);
    expect(sameName.body.error).toMatch(/username/);
  });
});

describe('login', () => {
  it('logs in with a safe cookie and never returns the hash', async () => {
    await register();
    const response = await login();
    expect(response.status).toBe(200);
    expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly; Secure; SameSite=Strict/);
    expect(JSON.stringify(response.body)).not.toMatch(/hash|\$2/i);
    expect((await account(cookieOf(response))).body.username).toBe('ali_1');
  });

  it('gives the same answer for a wrong password and an unknown account', async () => {
    await register();
    const wrong = await login({ password: 'wrong-password' });
    const unknown = await login({ username: 'nobody' });
    expect(wrong.status).toBe(401);
    expect([unknown.status, unknown.body]).toEqual([wrong.status, wrong.body]);
  });

  it('blocks after 5 failures for that account and IP address, for 15 minutes', async () => {
    await register();
    for (let i = 0; i < 5; i += 1) expect((await login({ password: 'wrong-password' })).status).toBe(401);
    expect((await login()).status).toBe(429);
    expect((await login({}, '10.0.0.2')).status).toBe(200);
    world.wait(15 * 60 + 1);
    expect((await login()).status).toBe(200);
  });

  it('checks at most 5 passwords when tries arrive together', async () => {
    await register();
    const answers = await Promise.all(Array.from({ length: 9 }, () => login({ password: 'wrong-password' })));
    expect(answers.filter(({ status }) => status === 401)).toHaveLength(5);
    expect(answers.filter(({ status }) => status === 429)).toHaveLength(4);
  });

  it('blocks unknown accounts too, so blocking reveals nothing', async () => {
    for (let i = 0; i < 5; i += 1) await login({ username: 'nobody' });
    expect((await login({ username: 'nobody' })).status).toBe(429);
  });

  it('resets the count after a successful login', async () => {
    await register();
    for (let round = 0; round < 2; round += 1) {
      for (let i = 0; i < 4; i += 1) expect((await login({ password: 'wrong-password' })).status).toBe(401);
      expect((await login()).status).toBe(200);
    }
  });
});

describe('sessions', () => {
  it('refuses the old session after logout', async () => {
    const cookie = await loggedIn();
    expect((await request(world.app).post('/api/auth/logout').set('Cookie', cookie)).status).toBe(204);
    expect((await account(cookie)).status).toBe(401);
  });

  it('times out after 2 hours without activity, not 2 hours after login', async () => {
    const cookie = await loggedIn();
    world.wait(90 * 60);
    expect((await account(cookie)).status).toBe(200);
    world.wait(90 * 60);
    expect((await account(cookie)).status).toBe(200);
    world.wait(2 * 60 * 60 + 1);
    expect((await account(cookie)).status).toBe(401);
  });

  it('stores only a hash of the cookie', async () => {
    const cookie = await loggedIn();
    const [session] = await world.db.select().from(tables.sessions);
    expect(cookie).not.toContain(session.tokenHash);
    expect((await account(`${SESSION_COOKIE}=${session.tokenHash}`)).status).toBe(401);
  });

  it('switches on the admin routes for admins only', async () => {
    const adminPage = (cookie = '') => request(world.app).get('/api/admin/events').set('Cookie', cookie);
    expect((await adminPage()).status).toBe(401);
    const cookie = await loggedIn();
    expect((await adminPage(cookie)).status).toBe(403);
    await world.db.update(tables.users).set({ role: 'admin' }).where(eq(tables.users.username, 'ali_1'));
    expect((await adminPage(cookie)).status).toBe(200);
  });

  it('switches on the game routes, for the player\'s own games', async () => {
    const games = (method, path, cookie = '') => request(world.app)[method](`/api/games${path}`).set('Cookie', cookie);
    expect((await games('get', '')).status).toBe(401);
    const ali = await loggedIn();
    const { body: game } = await games('post', '', ali);
    expect(game).toMatchObject({ step: 'budget', money: { unallocated: 100_000 } });
    await register({ username: 'siti', email: 'siti@example.com' });
    const siti = cookieOf(await login({ username: 'siti' }));
    expect((await games('get', `/${game.id}`, siti)).status).toBe(404);
    expect((await games('get', `/${game.id}`, ali)).status).toBe(200);
  });

  it('handles logins, saves and session updates that arrive together', async () => {
    const cookie = await loggedIn();
    world.wait(5 * 60);
    const calls = Array.from({ length: 5 }, () => [
      request(world.app).post('/api/games').set('Cookie', cookie), account(cookie), login(),
    ]).flat();
    const statuses = (await Promise.all(calls)).map(({ status }) => status);
    expect(statuses).toEqual(Array.from({ length: 5 }, () => [201, 200, 200]).flat());
  });
});

describe('forgotten password', () => {
  it('answers the same either way, and emails only the registered address', async () => {
    await register();
    const known = await askForLink();
    const unknown = await askForLink('nobody@example.com');
    expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
    expect(world.emails).toHaveLength(1);
    expect(world.emails[0]).toMatchObject({ to: 'ali@example.com', minutes: 30 });
    expect(world.emails[0].link).toMatch(/^https:\/\/pawket\.test\/reset-password#token=/);
  });

  it('sets a new password, ends old sessions, and works only once', async () => {
    const cookie = await loggedIn();
    await askForLink();
    const body = { token: tokenIn(world.emails[0]), password: 'new-password' };
    expect((await post('/auth/reset-password', body)).status).toBe(200);
    expect((await account(cookie)).status).toBe(401);
    expect((await login()).status).toBe(401);
    expect((await login({ password: 'new-password' })).status).toBe(200);
    expect((await post('/auth/reset-password', body)).status).toBe(400);
  });

  it('refuses expired, replaced and made-up links', async () => {
    await register();
    await askForLink();
    await askForLink();
    const reset = (token) => post('/auth/reset-password', { token, password: 'new-password' });
    expect((await reset(tokenIn(world.emails[0]))).status).toBe(400);
    expect((await reset('made-up')).status).toBe(400);
    expect((await reset(undefined)).status).toBe(400);
    world.wait(30 * 60 + 1);
    expect((await reset(tokenIn(world.emails[1]))).status).toBe(400);
  });

  it('sends at most 3 emails an hour for one address, or from one IP address', async () => {
    await register();
    for (let i = 0; i < 5; i += 1) expect((await askForLink(ALI.email, `10.1.0.${i}`)).status).toBe(200);
    expect(world.emails).toHaveLength(3);
    for (let i = 0; i < 3; i += 1) await askForLink(`nobody${i}@example.com`, '10.2.0.1');
    await register({ username: 'second', email: 'second@example.com' });
    await askForLink('second@example.com', '10.2.0.1');
    expect(world.emails).toHaveLength(3);
    await askForLink('second@example.com', '10.2.0.2');
    expect(world.emails).toHaveLength(4);
  });
});

describe('managing an account', () => {
  it('needs the current password to change anything', async () => {
    const cookie = await loggedIn();
    const response = await account(cookie, 'put').send({ email: 'new@example.com', currentPassword: 'wrong-password' });
    expect(response.status).toBe(400);
    expect((await account(cookie)).body.email).toBe('ali@example.com');
  });

  it('changes the password, keeps this session, and ends others and old reset links', async () => {
    const cookie = await loggedIn();
    const other = cookieOf(await login());
    await askForLink();
    const change = { newPassword: 'new-password', currentPassword: ALI.password };
    expect((await account(cookie, 'put').send(change)).status).toBe(200);
    expect((await account(cookie)).status).toBe(200);
    expect((await account(other)).status).toBe(401);
    expect((await login({ password: 'new-password' })).status).toBe(200);
    const reset = await post('/auth/reset-password', { token: tokenIn(world.emails[0]), password: 'another-one' });
    expect(reset.status).toBe(400);
  });

  it('refuses an email used by someone else', async () => {
    const cookie = await loggedIn();
    await register({ username: 'second', email: 'second@example.com' });
    const response = await account(cookie, 'put').send({ email: 'Second@example.com', currentPassword: ALI.password });
    expect(response.status).toBe(409);
  });

  it('deletes the account with its games and sessions', async () => {
    const cookie = await loggedIn();
    expect((await request(world.app).post('/api/games').set('Cookie', cookie)).status).toBe(201);
    expect((await account(cookie, 'delete').send({ currentPassword: 'wrong-password' })).status).toBe(400);
    expect((await account(cookie, 'delete').send({ currentPassword: ALI.password })).status).toBe(204);
    for (const table of ['users', 'sessions', 'games']) expect(await world.db.select().from(tables[table])).toHaveLength(0);
  });
});

describe('sending email', () => {
  it('logs a failure without the address or the link', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    world.close();
    const fetch = async () => new Response('ali@example.com', { status: 401 });
    world = await createWorld({ mailer: createBrevoMailer({ apiKey: 'test', from: 'game@example.com', fetch }) });
    await register();
    expect((await askForLink()).status).toBe(200);
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).toContain('status 401');
    expect(logged).not.toMatch(/ali@example|token=/);
  });

  it('never prints a reset link in production', async () => {
    const print = vi.spyOn(console, 'log').mockImplementation(() => {});
    await expect(createMailer({ isProduction: true }).sendResetLink({ link: 'secret' })).rejects.toThrow('not set');
    expect(print).not.toHaveBeenCalled();
  });
});
