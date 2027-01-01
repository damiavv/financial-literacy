// The finance rules together with the real database and update function.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { games, monthlyRecords, transactions } from '../src/db/schema.js';
import { buyInvestment, sellInvestment, updateInvestments } from '../src/finance/investments.js';
import { repayLoans, takeLoan } from '../src/finance/loans.js';
import { getMonthlySnapshot } from '../src/finance/snapshot.js';
import { loadGameState } from '../src/game/state.js';
import { applyEffects } from '../src/game/update.js';
import { startMonthEffects } from '../src/money/start-month.js';
import { addGame, createTestDatabase } from './helpers.js';

const rm = (amount) => amount * 100;
let database, db, gameId;
beforeEach(async () => {
  database = await createTestDatabase();
  db = database.db;
  gameId = (await addGame(db)).game.id;
});
afterEach(() => database.close());

// Stand-ins for the routes that Members 1, 2 and 4 are building.
const step = (getEffects, options, values = {}) => db.transaction(async (tx) => {
  const effects = getEffects(await loadGameState(tx, gameId));
  if (values.currentMonth) await tx.insert(monthlyRecords).values({ gameId, month: values.currentMonth });
  if (Object.keys(values).length > 0) await tx.update(games).set(values).where(eq(games.id, gameId));
  return applyEffects(tx, gameId, effects, options);
});
const startMonth = (month) => step((state) => startMonthEffects(state, { repayLoans }), { type: 'salary' }, { currentMonth: month, currentStep: 'budget' });
const move = (target, amount) => ({ target, change: amount, reason: 'Your budget' });

async function closeMonth() {
  const { state } = await step((current) => updateInvestments(current, () => 0.99), undefined, { currentStep: 'result' });
  const rows = await db.select().from(transactions).where(eq(transactions.monthlyRecordId, state.monthlyRecordId));
  const snapshot = getMonthlySnapshot(state, rows);
  await db.update(monthlyRecords).set({ ...snapshot, closedAt: new Date() }).where(eq(monthlyRecords.id, state.monthlyRecordId));
  const [saved] = await db.select().from(monthlyRecords).where(eq(monthlyRecords.id, state.monthlyRecordId));
  expect(saved).toMatchObject(snapshot); // every figure has a column
  return snapshot;
}

it('plays a loan and an investment from start to finish, and the monthly figures add up', async () => {
  // Month 1: budget RM1,000, buy food, and borrow for the vet.
  await step(() => [move('unallocated', rm(1000))], { type: 'salary' });
  await step((state) => [
    move('unallocated', -rm(1000)), move('needs', rm(500)), move('wants', rm(100)), move('savings', rm(400)),
    buyInvestment(state, 'growth', rm(100)),
  ], { type: 'budget' });
  await step(() => [{ target: 'needs', change: -rm(70), reason: 'Bought food' }], { type: 'purchase', itemKey: 'food' });
  await step((state) => [takeLoan(state, rm(80), 'Borrowed for the vet'), { target: 'needs', change: -rm(80), reason: 'Paid the vet' }], { type: 'event' });

  expect(await closeMonth()).toEqual({
    salarySen: rm(1000), repaymentSen: 0, spentNeedsSen: rm(150), spentWantsSen: 0,
    addedSavingsSen: rm(300), investedSen: rm(100),
    unallocatedSen: 0, savingsSen: rm(300), investmentsValueSen: rm(112), debtOwedSen: rm(88),
    goalTargetSen: null, goalReached: false,
    hunger: 80, cleanliness: 80, happiness: 80, health: 90,
  });

  // Months 2 to 4: the loan is repaid in 3 parts.
  const repaid = [];
  for (const month of [2, 3, 4]) {
    await startMonth(month);
    repaid.push((await closeMonth()).repaymentSen);
  }
  expect(repaid).toEqual([2933, 2933, 2934]);
  expect((await loadGameState(db, gameId)).loans[0]).toMatchObject({ status: 'paid', amountOwedSen: 0 });

  // Month 5: the investment can be sold, and its value goes back into Savings.
  await startMonth(5);
  const before = await loadGameState(db, gameId);
  expect(before.investments[0].currentValueSen).toBe(15735); // +12% four times, rounded each month
  const { state } = await step((current) => [sellInvestment(current, current.investments[0].id)]);
  expect(state.money.savings).toBe(rm(300) + 15735);

  // Selling is not new saving.
  expect(await closeMonth()).toMatchObject({ addedSavingsSen: 0, investedSen: 0, repaymentSen: 0, investmentsValueSen: 0, debtOwedSen: 0 });
});

it('keeps the goal reached this month, even when the next one is already set', async () => {
  const state = { ...(await loadGameState(db, gameId)), month: 3 };
  const goal = (goals) => {
    const { goalTargetSen, goalReached } = getMonthlySnapshot({ ...state, goals }, []);
    return [goalTargetSen, goalReached];
  };
  const old = { targetSen: rm(1000), monthReached: 2 };
  const now = { targetSen: rm(2000), monthReached: 3 };
  const next = { targetSen: rm(4000), monthReached: null };
  expect(goal([old, now, next])).toEqual([rm(2000), true]);
  expect(goal([old, next])).toEqual([rm(4000), false]);
  expect(goal([old])).toEqual([null, false]);
});
