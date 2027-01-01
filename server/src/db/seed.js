// Loads the life events and creates the first admin. Safe to run again: it never changes
// events or accounts that already exist.
import { fileURLToPath } from 'node:url';
import { eq, or } from 'drizzle-orm';
import { hashPassword, isPasswordTooLong, MAX_PASSWORD_BYTES } from '../auth/passwords.js';
import { loadEnv } from '../config/env.js';
import { EVENTS } from '../data/events.js';
import { addEvents } from '../events/admin.js';
import { describeError } from '../middleware/errors.js';
import { createDatabase } from './client.js';
import { events, users } from './schema.js';

const MIN_ADMIN_PASSWORD = 12; // TODO: placeholder

function readAdmin(source) {
  const username = source.ADMIN_USERNAME?.trim().toLowerCase();
  const email = source.ADMIN_EMAIL?.trim().toLowerCase();
  const password = source.ADMIN_PASSWORD;

  // The messages name the setting but never repeat its value.
  if (!username || !email || !password) {
    throw new Error('Set ADMIN_USERNAME, ADMIN_EMAIL and ADMIN_PASSWORD first (in server/.env)');
  }
  if (/\s/.test(username)) throw new Error('ADMIN_USERNAME cannot contain spaces');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('ADMIN_EMAIL is not a valid email address');
  if (password.length < MIN_ADMIN_PASSWORD) {
    throw new Error(`ADMIN_PASSWORD must have at least ${MIN_ADMIN_PASSWORD} characters`);
  }
  if (isPasswordTooLong(password)) throw new Error(`ADMIN_PASSWORD can be at most ${MAX_PASSWORD_BYTES} bytes`);
  return { username, email, password };
}

// Returns how many events it added. Once any event exists it adds none, because admins may
// have edited or deleted the original ones.
export async function seedEvents(db, list = EVENTS) {
  return db.transaction(async (tx) => {
    const existing = await tx.select({ id: events.id }).from(events).limit(1);
    if (existing.length > 0) return 0;
    await addEvents(tx, list);
    return list.length;
  });
}

// Returns true if it created the admin, or false if there already was one.
export async function seedAdmin(db, source = process.env) {
  const adminExists = async (connection) =>
    (await connection.select({ id: users.id }).from(users).where(eq(users.role, 'admin')).limit(1)).length > 0;
  if (await adminExists(db)) return false;

  const { username, email, password } = readAdmin(source);
  const passwordHash = await hashPassword(password);

  return db.transaction(async (tx) => {
    if (await adminExists(tx)) return false;
    // Never turn a player's account into an admin.
    const taken = await tx.select({ id: users.id }).from(users).where(or(eq(users.username, username), eq(users.email, email)));
    if (taken.length > 0) throw new Error('A player already uses ADMIN_USERNAME or ADMIN_EMAIL. Choose different ones');
    await tx.insert(users).values({ username, email, passwordHash, role: 'admin' });
    return true;
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const { client, db } = createDatabase(loadEnv());
    // Events first, so they load even if the admin settings are missing.
    const added = await seedEvents(db);
    console.log(added > 0 ? `Added ${added} life events` : 'There are already life events, so none were added');
    const created = await seedAdmin(db);
    client.close();
    console.log(created ? 'Created the first admin' : 'There is already an admin, so none was created');
  } catch (error) {
    console.error('Seed failed:', describeError(error).split('\n')[0]);
    process.exitCode = 1;
  }
}
