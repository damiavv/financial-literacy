import { and, eq, gt, isNull, lte, ne } from 'drizzle-orm';
import { passwordResetTokens as resets, sessions, users } from '../db/schema.js';

// Every database query for accounts, sessions and reset links. Times are Date objects.
// Every write is in a transaction: on a local file those take turns (db/client.js), so a login
// never fails because another request is saving.

const first = async (query) => (await query)[0] ?? null;
const openResets = (userId) => and(eq(resets.userId, userId), isNull(resets.usedAt));
const workingReset = (tokenHash, time) =>
  and(eq(resets.tokenHash, tokenHash), isNull(resets.usedAt), gt(resets.expiresAt, time));

export const findUserByUsername = (db, username) => first(db.select().from(users).where(eq(users.username, username)));
export const findUserByEmail = (db, email) => first(db.select().from(users).where(eq(users.email, email)));
export const findUserById = (db, id) => first(db.select().from(users).where(eq(users.id, id)));

export const createUser = (db, values) => db.transaction((tx) => first(tx.insert(users).values(values).returning()));

// The database deletes the user's sessions, reset links and games with them.
export const deleteUser = (db, id) => db.transaction((tx) => tx.delete(users).where(eq(users.id, id)));

// Also cancels reset links and logs out other devices, in case someone else was using them.
export function updateUser(db, id, values, { keepSessionId, time }) {
  return db.transaction(async (tx) => {
    await tx.update(users).set(values).where(eq(users.id, id));
    await tx.update(resets).set({ usedAt: time }).where(openResets(id));
    await tx.delete(sessions).where(and(eq(sessions.userId, id), ne(sessions.id, keepSessionId)));
  });
}

// Replaces this browser's old session, and clears out every session that has timed out.
export function createSession(db, values, oldTokenHash) {
  return db.transaction(async (tx) => {
    await tx.delete(sessions).where(lte(sessions.expiresAt, values.createdAt));
    if (oldTokenHash) await tx.delete(sessions).where(eq(sessions.tokenHash, oldTokenHash));
    await tx.insert(sessions).values(values);
  });
}

export const findSession = (db, tokenHash, time) =>
  first(
    db
      .select({ id: sessions.id, expiresAt: sessions.expiresAt, user: { id: users.id, username: users.username, role: users.role } })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, time))),
  );

export const extendSession = (db, id, expiresAt) =>
  db.transaction((tx) => tx.update(sessions).set({ expiresAt }).where(eq(sessions.id, id)));

export const deleteSession = (db, tokenHash) =>
  db.transaction((tx) => tx.delete(sessions).where(eq(sessions.tokenHash, tokenHash)));

// Only the newest link works.
export function replaceResetToken(db, values) {
  return db.transaction(async (tx) => {
    await tx.update(resets).set({ usedAt: values.createdAt }).where(openResets(values.userId));
    await tx.insert(resets).values(values);
  });
}

export const resetTokenWorks = async (db, tokenHash, time) =>
  Boolean(await first(db.select({ id: resets.id }).from(resets).where(workingReset(tokenHash, time))));

// Uses up the link, saves the password and ends every session, or does nothing and returns false.
export function usePasswordReset(db, { tokenHash, passwordHash, time }) {
  return db.transaction(async (tx) => {
    const used = await first(tx.update(resets).set({ usedAt: time }).where(workingReset(tokenHash, time)).returning());
    if (!used) return false;
    await tx.update(users).set({ passwordHash }).where(eq(users.id, used.userId));
    await tx.delete(sessions).where(eq(sessions.userId, used.userId));
    return true;
  });
}

// Which unique column a failed insert or update clashed with, if any.
export function clashingColumn(error) {
  for (let e = error; e; e = e.cause) {
    const match = /UNIQUE constraint failed: users\.(\w+)/.exec(e.message ?? '');
    if (match) return match[1];
  }
  return null;
}
