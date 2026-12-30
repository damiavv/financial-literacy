import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as s from '../src/db/schema.js';
import { addGame, addUser, createTestDatabase } from './helpers.js';

let database;
let db;

beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
});
afterAll(() => database.close());

const refused = async (query, reason) => {
  const error = await query.then(() => null, (e) => e);
  expect(error, 'the database accepted bad data').not.toBeNull();
  expect(String(error.cause?.message ?? error.message)).toMatch(reason);
};

async function addEvent() {
  const [event] = await db.insert(s.events).values({ title: 'Sick', description: 'Vet', category: 'pet_emergency' }).returning();
  const [choice] = await db
    .insert(s.eventChoices)
    .values({ eventId: event.id, position: 1, label: 'Wait', effects: [{ target: 'health', change: -55, reason: 'Waited' }], resultText: 'r', lesson: 'l' })
    .returning();
  return { event, choice };
}

describe('users', () => {
  it('refuses a username or email that is already used', async () => {
    const user = await addUser(db);
    await refused(addUser(db, { username: user.username }), /UNIQUE/);
    await refused(addUser(db, { email: user.email }), /UNIQUE/);
  });

  it('refuses capital letters, so the same name cannot register twice', async () => {
    await refused(addUser(db, { username: 'Ali' }), /CHECK/);
    await refused(addUser(db, { email: 'Ali@example.com' }), /CHECK/);
  });

  it('makes new users players, and refuses unknown roles', async () => {
    expect((await addUser(db)).role).toBe('player');
    await refused(addUser(db, { role: 'owner' }), /CHECK/);
  });
});

describe('games', () => {
  it.each([
    ['money below 0', { needsSen: -1 }],
    ['unallocated below 0', { unallocatedSen: -1 }],
    ['a stat above 100', { health: 101 }],
    ['a stat below 0', { hunger: -1 }],
    ['an unknown step', { currentStep: 'party' }],
    ['care without a week', { currentStep: 'care' }],
    ['week 5', { currentStep: 'care', currentWeek: 5 }],
    ['a week outside care', { currentWeek: 1 }],
  ])('refuses %s', async (_name, values) => {
    await refused(addGame(db, values), /CHECK/);
  });

  it('allows only one record per month', async () => {
    const { game } = await addGame(db);
    await refused(db.insert(s.monthlyRecords).values({ gameId: game.id, month: 1 }), /UNIQUE/);
  });

  it('allows a new savings goal only after the last one is reached', async () => {
    const { game } = await addGame(db);
    const goal = { gameId: game.id, targetSen: 100000, monthSet: 1 };
    await db.insert(s.savingsGoals).values(goal);
    await refused(db.insert(s.savingsGoals).values(goal), /UNIQUE/);
    await db.update(s.savingsGoals).set({ monthReached: 3 }).where(eq(s.savingsGoals.gameId, game.id));
    await db.insert(s.savingsGoals).values({ ...goal, targetSen: 200000, monthSet: 4 });
  });
});

describe('loans and investments', () => {
  it('refuses a paid loan that still has money owed', async () => {
    const { game } = await addGame(db);
    const loan = { gameId: game.id, amountBorrowedSen: 8000, amountOwedSen: 8800, monthlyRepaymentSen: 2933, monthTaken: 1, reason: 'Vet' };
    await refused(db.insert(s.loans).values({ ...loan, status: 'paid' }), /CHECK/);
    await db.insert(s.loans).values(loan);
  });

  it('refuses a sold investment without its sale details', async () => {
    const { game } = await addGame(db);
    const holding = { gameId: game.id, optionKey: 'steady', amountInvestedSen: 5000, currentValueSen: 5000, monthStarted: 1 };
    await refused(db.insert(s.investments).values({ ...holding, status: 'sold' }), /CHECK/);
    await db.insert(s.investments).values(holding);
  });
});

describe('events', () => {
  it('stores effects as a list', async () => {
    const { choice } = await addEvent();
    const [saved] = await db.select().from(s.eventChoices).where(eq(s.eventChoices.id, choice.id));
    expect(saved.effects).toEqual([{ target: 'health', change: -55, reason: 'Waited' }]);
  });

  it('allows one event per month, and only a choice from that event', async () => {
    const { game, month } = await addGame(db);
    const { event } = await addEvent();
    const other = await addEvent();
    const row = { gameId: game.id, monthlyRecordId: month.id, eventId: event.id };
    await refused(db.insert(s.eventHistory).values({ ...row, choiceId: other.choice.id, chosenAt: new Date() }), /FOREIGN KEY/);
    await db.insert(s.eventHistory).values(row);
    await refused(db.insert(s.eventHistory).values({ ...row, eventId: other.event.id }), /UNIQUE/);
  });

  it('refuses to delete an event that a game has used, but deletes an unused one', async () => {
    const { game, month } = await addGame(db);
    const { event } = await addEvent();
    await db.insert(s.eventHistory).values({ gameId: game.id, monthlyRecordId: month.id, eventId: event.id });
    await refused(db.delete(s.events).where(eq(s.events.id, event.id)), /FOREIGN KEY/);

    const unused = await addEvent();
    await db.delete(s.events).where(eq(s.events.id, unused.event.id));
    expect(await db.select().from(s.eventChoices).where(eq(s.eventChoices.eventId, unused.event.id))).toEqual([]);
  });
});

describe('deleting and transactions', () => {
  it('deletes everything a user owns', async () => {
    const { game, month } = await addGame(db);
    const { event } = await addEvent();
    await db.insert(s.sessions).values({ userId: game.userId, tokenHash: 'a', expiresAt: new Date() });
    await db.insert(s.passwordResetTokens).values({ userId: game.userId, tokenHash: 'a', expiresAt: new Date() });
    await db.insert(s.eventHistory).values({ gameId: game.id, monthlyRecordId: month.id, eventId: event.id });
    await db.insert(s.transactions).values({ gameId: game.id, monthlyRecordId: month.id, type: 'salary', target: 'unallocated', changeSen: 100000, reason: 'Salary' });
    await db.insert(s.statChanges).values({ gameId: game.id, monthlyRecordId: month.id, stat: 'hunger', change: -10, reason: 'A week went by' });

    await db.delete(s.users).where(eq(s.users.id, game.userId));

    for (const table of [s.monthlyRecords, s.eventHistory, s.transactions, s.statChanges]) {
      expect(await db.select().from(table).where(eq(table.gameId, game.id))).toEqual([]);
    }
    for (const table of [s.sessions, s.passwordResetTokens, s.games]) {
      expect(await db.select().from(table).where(eq(table.userId, game.userId))).toEqual([]);
    }
  });

  it('undoes everything when one part of a transaction fails', async () => {
    const { game } = await addGame(db, { savingsSen: 5000 });
    await refused(
      db.transaction(async (tx) => {
        await tx.update(s.games).set({ happiness: 10 }).where(eq(s.games.id, game.id));
        await tx.update(s.games).set({ savingsSen: -1 }).where(eq(s.games.id, game.id));
      }),
      /CHECK/,
    );
    const [after] = await db.select().from(s.games).where(eq(s.games.id, game.id));
    expect(after).toMatchObject({ happiness: 80, savingsSen: 5000 });
  });

  // The database driver opens a new connection after a transaction, which could lose the setting.
  it('still enforces foreign keys during and after a transaction', async () => {
    const orphan = { gameId: 999999, month: 1 };
    await refused(db.transaction((tx) => tx.insert(s.monthlyRecords).values(orphan)), /FOREIGN KEY/);
    await refused(db.insert(s.monthlyRecords).values(orphan), /FOREIGN KEY/);
  });
});
