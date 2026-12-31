import bcrypt from 'bcrypt';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { hashPassword } from '../src/auth/passwords.js';
import { users } from '../src/db/schema.js';
import { seedAdmin } from '../src/db/seed.js';
import { addUser, createTestDatabase } from './helpers.js';

const settings = { ADMIN_USERNAME: ' Boss ', ADMIN_EMAIL: 'Boss@Example.com', ADMIN_PASSWORD: 'correct horse battery' };

let database;
let db;
beforeEach(async () => {
  database = await createTestDatabase();
  db = database.db;
});
afterEach(() => database.close());

describe('first admin', () => {
  it('creates an admin with a hashed password', async () => {
    expect(await seedAdmin(db, settings)).toBe(true);
    const [admin, ...others] = await db.select().from(users);
    expect(others).toEqual([]);
    expect(admin).toMatchObject({ username: 'boss', email: 'boss@example.com', role: 'admin' });
    expect(bcrypt.getRounds(admin.passwordHash)).toBeGreaterThanOrEqual(10);
    expect(await bcrypt.compare(settings.ADMIN_PASSWORD, admin.passwordHash)).toBe(true);
  });

  it('changes nothing when there is already an admin, even without settings', async () => {
    await seedAdmin(db, settings);
    const before = await db.select().from(users);
    expect(await seedAdmin(db, { ...settings, ADMIN_USERNAME: 'other', ADMIN_PASSWORD: 'a different password' })).toBe(false);
    expect(await seedAdmin(db, {})).toBe(false);
    expect(await db.select().from(users)).toEqual(before);
  });

  it('creates only one admin when run twice at the same time', async () => {
    const other = { ...settings, ADMIN_USERNAME: 'other', ADMIN_EMAIL: 'other@example.com' };
    const results = await Promise.all([seedAdmin(db, settings), seedAdmin(db, other)]);
    expect(results.sort()).toEqual([false, true]);
    expect(await db.select().from(users)).toHaveLength(1);
  });

  it.each([{ username: 'boss' }, { email: 'boss@example.com' }])('never turns a player into an admin: %o', async (values) => {
    await addUser(db, values);
    await expect(seedAdmin(db, settings)).rejects.toThrow(/already uses/);
    expect(await db.select().from(users)).toMatchObject([{ role: 'player' }]);
  });

  it.each([
    ['a missing username', { ADMIN_USERNAME: '' }],
    ['a missing email', { ADMIN_EMAIL: undefined }],
    ['a missing password', { ADMIN_PASSWORD: '' }],
    ['a username with spaces', { ADMIN_USERNAME: 'the boss' }],
    ['a bad email', { ADMIN_EMAIL: 'secret-value' }],
    ['a short password', { ADMIN_PASSWORD: 'secret-valu' }],
    ['a password over 72 bytes', { ADMIN_PASSWORD: `secret-value${'é'.repeat(31)}` }],
  ])('refuses %s, without repeating the value', async (_name, change) => {
    const error = await seedAdmin(db, { ...settings, ...change }).catch((e) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error.message).toMatch(/ADMIN_/);
    expect(error.message).not.toMatch(/secret-valu|the boss/);
    expect(await db.select().from(users)).toEqual([]);
  });
});

it('hashes passwords of exactly 72 bytes, and refuses longer ones', async () => {
  expect(await hashPassword('é'.repeat(36))).toMatch(/^\$2b\$/);
  await expect(hashPassword('é'.repeat(37))).rejects.toThrow(RangeError);
});
