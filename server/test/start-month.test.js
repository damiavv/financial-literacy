import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { games, loans, monthlyRecords } from '../src/db/schema.js';
import { loadGameState } from '../src/game/state.js';
import { applyEffects } from '../src/game/update.js';
import { startMonthEffects } from '../src/money/start-month.js';
import { addGame, createTestDatabase } from './helpers.js';

const rm = (amount) => amount * 100;
let database, db, gameId;
beforeEach(async () => { database = await createTestDatabase(); db = database.db; });
afterEach(() => database.close());

// Stand-in for Member 3's rule, until it exists.
const repayLoans = (state) => state.loans.filter(({ status }) => status === 'active').map((loan) => ({
  action: 'repay_loan',
  details: { loanId: loan.id, amountSen: Math.min(loan.monthlyRepaymentSen, loan.amountOwedSen) },
  reason: 'Loan repayment',
}));

// Stand-in for Member 1's next-month route: everything in one transaction.
const nextMonth = () => db.transaction(async (tx) => {
  const state = await loadGameState(tx, gameId);
  const effects = startMonthEffects(state, { repayLoans });
  await tx.insert(monthlyRecords).values({ gameId, month: state.month + 1 });
  await tx.update(games).set({ currentMonth: state.month + 1, currentStep: 'budget' }).where(eq(games.id, gameId));
  return applyEffects(tx, gameId, effects, { type: 'salary' });
});

const start = async (values) => { gameId = (await addGame(db, { currentStep: 'result', ...values })).game.id; };
const addLoan = (owed, monthly) => db.insert(loans).values({
  gameId, amountBorrowedSen: owed, amountOwedSen: owed, monthlyRepaymentSen: monthly, monthTaken: 1, reason: 'Vet',
});

describe('start of month', () => {
  it('adds the salary', async () => {
    await start();
    const { state, moneyChanges } = await nextMonth();
    expect(state).toMatchObject({ month: 2, step: 'budget', money: { unallocated: rm(1000) } });
    expect(moneyChanges).toEqual([{ target: 'unallocated', changeSen: rm(1000), reason: 'Your salary for this month' }]);
  });

  it('takes the repayment after the salary, even from an empty balance', async () => {
    await start();
    await addLoan(rm(300), rm(100));
    const { state } = await nextMonth();
    expect(state.money.unallocated).toBe(rm(900));
    expect(state.loans[0].amountOwedSen).toBe(rm(200));
  });

  it("keeps last month's bonus, and leftover Needs and Wants", async () => {
    await start({ unallocatedSen: rm(100), needsSen: rm(30), wantsSen: rm(20) });
    expect((await nextMonth()).state.money).toMatchObject({ unallocated: rm(1100), needs: rm(30), wants: rm(20) });
  });

  it('pays only once when the player clicks twice', async () => {
    await start();
    const results = await Promise.allSettled([nextMonth(), nextMonth()]);
    expect(results.map(({ status }) => status)).toEqual(['fulfilled', 'rejected']);
    expect(results[1].reason.status).toBe(409);
    expect(await loadGameState(db, gameId)).toMatchObject({ month: 2, money: { unallocated: rm(1000) } });
  });

  it.each(['budget', 'care', 'event', 'finished'])('refuses to start from the %s step', async (step) => {
    await start({ currentStep: step, currentWeek: step === 'care' ? 1 : null });
    await expect(nextMonth()).rejects.toMatchObject({ status: 409 });
    expect((await loadGameState(db, gameId)).money.unallocated).toBe(0);
  });
});
