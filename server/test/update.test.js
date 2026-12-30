import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as s from '../src/db/schema.js';
import { loadGameState, totalDebt, totalInvestments } from '../src/game/state.js';
import { applyEffects } from '../src/game/update.js';
import { addGame, createTestDatabase } from './helpers.js';

let database;
let db;

beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
});
afterAll(() => database.close());

const reason = 'Test';
const event = { type: 'event' };
const apply = (game, effects, options) => db.transaction((tx) => applyEffects(tx, game.id, effects, options));
const add = (target, change) => ({ target, change, reason });
const act = (action, details) => ({ action, details, reason });
const vetLoan = act('take_loan', { amountBorrowedSen: 8000, amountOwedSen: 8800, monthlyRepaymentSen: 2933 });

const moneyRows = (game) => db.select().from(s.transactions).where(eq(s.transactions.gameId, game.id));
const statRows = (game) => db.select().from(s.statChanges).where(eq(s.statChanges.gameId, game.id));

async function expectRefused(game, effects, options, error) {
  const before = await loadGameState(db, game.id);
  const rows = [await moneyRows(game), await statRows(game)];
  await expect(apply(game, effects, options)).rejects.toMatchObject(error);
  expect(await loadGameState(db, game.id)).toEqual(before);
  expect([await moneyRows(game), await statRows(game)]).toEqual(rows);
}

const notEnough = (name) => ({ status: 409, message: `You don't have enough ${name} for this.` });

describe('number changes', () => {
  it('changes money and stats, and records both with the reason and week', async () => {
    const { game, month } = await addGame(db, { needsSen: 7000, hunger: 50, currentStep: 'care', currentWeek: 2 });
    const result = await apply(game, [add('needs', -7000), add('hunger', 10)], { type: 'purchase', itemKey: 'food' });

    expect(result).toMatchObject({
      state: { money: { needs: 0 }, stats: { hunger: 60 } },
      moneyChanges: [{ target: 'needs', changeSen: -7000, reason }],
      statChanges: [{ stat: 'hunger', change: 10, reason }],
      goalReached: false,
    });
    expect(await loadGameState(db, game.id)).toEqual(result.state);
    const shared = { monthlyRecordId: month.id, week: 2, reason };
    expect(await moneyRows(game)).toMatchObject([{ ...shared, type: 'purchase', itemKey: 'food', target: 'needs', changeSen: -7000 }]);
    expect(await statRows(game)).toMatchObject([{ ...shared, stat: 'hunger', change: 10 }]);
  });

  it('keeps stats between 0 and 100, and records only the real change', async () => {
    const { game } = await addGame(db, { hunger: 95, cleanliness: 3, happiness: 100 });
    const { state } = await apply(game, [add('hunger', 10), add('cleanliness', -8), add('happiness', 5)]);
    expect(state.stats).toMatchObject({ hunger: 100, cleanliness: 0, happiness: 100 });
    expect(await statRows(game)).toMatchObject([{ stat: 'hunger', change: 5 }, { stat: 'cleanliness', change: -3 }]);
  });

  it('ignores changes of 0', async () => {
    const { game } = await addGame(db);
    await apply(game, [add('wants', 0), add('hunger', 0)], { type: 'budget' });
    expect([...(await moneyRows(game)), ...(await statRows(game))]).toEqual([]);
  });
});

describe('all or nothing', () => {
  it.each([
    ['unallocated', 'unallocated money'],
    ['needs', 'Needs money'],
    ['wants', 'Wants money'],
    ['savings', 'savings'],
  ])('refuses to take %s below 0, and keeps none of the list', async (target, name) => {
    const { game } = await addGame(db);
    await expectRefused(game, [add('happiness', -10), vetLoan, add('unallocated', 500), add(target, -9000)], event, notEnough(name));
  });

  it('checks each effect in order, so a loan must come before it is spent', async () => {
    const { game } = await addGame(db);
    await expectRefused(game, [add('needs', -8000), vetLoan], event, notEnough('Needs money'));
    const { state } = await apply(game, [vetLoan, add('needs', -8000), add('health', -10)], event);
    expect(state.money.needs).toBe(0);
    expect(state.stats.health).toBe(80);
  });

  it('undoes the changes when something later in the same transaction fails', async () => {
    const { game } = await addGame(db);
    const work = db.transaction(async (tx) => {
      await applyEffects(tx, game.id, [add('savings', 5000)], event);
      throw new Error('later step failed');
    });
    await expect(work).rejects.toThrow('later step failed');
    expect((await loadGameState(db, game.id)).money.savings).toBe(0);
    expect(await moneyRows(game)).toEqual([]);
  });

  it('refuses to run outside a transaction', async () => {
    const { game } = await addGame(db);
    await expect(applyEffects(db, game.id, [])).rejects.toThrow(/inside db.transaction/);
  });

  it('never spends the same money twice when two requests arrive together', async () => {
    const { game } = await addGame(db, { savingsSen: 8000 });
    const pay = () => apply(game, [add('savings', -8000)], event);
    const results = await Promise.allSettled([pay(), pay()]);
    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(results.find((result) => result.status === 'rejected').reason).toMatchObject(notEnough('savings'));
    expect((await loadGameState(db, game.id)).money.savings).toBe(0);
    expect(await moneyRows(game)).toHaveLength(1);
  });
});

it('lets different players play at the same time', async () => {
  const players = await Promise.all([1, 2, 3, 4, 5].map(() => addGame(db)));
  const results = await Promise.all(players.map(({ game }) => apply(game, [add('savings', 100)], event)));
  expect(results.map(({ state }) => state.money.savings)).toEqual([100, 100, 100, 100, 100]);
});

describe('loans', () => {
  it('adds the loan, puts the money into Needs, and links the history to it', async () => {
    const { game } = await addGame(db);
    const { state } = await apply(game, [vetLoan], event);
    expect(state.money.needs).toBe(8000);
    expect(totalDebt(state)).toBe(8800);
    expect(state.loans).toMatchObject([{ amountBorrowedSen: 8000, amountOwedSen: 8800, monthTaken: 1, reason, status: 'active' }]);
    const loanId = state.loans[0].id;
    expect(await moneyRows(game)).toMatchObject([
      { type: 'loan_taken', target: 'needs', changeSen: 8000, loanId },
      { type: 'loan_taken', target: 'debt', changeSen: 8800, loanId },
    ]);
  });

  it('repays from unallocated, and marks the loan paid when nothing is owed', async () => {
    const { game } = await addGame(db);
    const { state } = await apply(game, [vetLoan], event);
    const repay = (amountSen) => act('repay_loan', { loanId: state.loans[0].id, amountSen });
    const first = await apply(game, [add('unallocated', 10000), repay(2933)], { type: 'salary' });
    expect(first.state).toMatchObject({ money: { unallocated: 7067 }, loans: [{ amountOwedSen: 5867, status: 'active' }] });

    await expectRefused(game, [repay(5868)], {}, { name: 'TypeError' });
    const last = await apply(game, [repay(5867)]);
    expect(last.state.loans).toMatchObject([{ amountOwedSen: 0, status: 'paid' }]);
    expect(totalDebt(last.state)).toBe(0);
    await expectRefused(game, [repay(1)], {}, { status: 409 });
  });
});

describe('investments', () => {
  const buy = act('buy_investment', { optionKey: 'steady', amountSen: 5000 });

  it('buys from savings, updates the value and sells back into savings', async () => {
    const { game } = await addGame(db, { savingsSen: 6000 });
    const bought = await apply(game, [buy]);
    expect(bought.state.money.savings).toBe(1000);
    expect(totalInvestments(bought.state)).toBe(5000);

    const investmentId = bought.state.investments[0].id;
    const updated = await apply(game, [act('update_investment_value', { investmentId, newValueSen: 4500 })]);
    expect(totalInvestments(updated.state)).toBe(4500);
    expect(updated.state.money.savings).toBe(1000);

    const sell = act('sell_investment', { investmentId });
    const sold = await apply(game, [sell]);
    expect(sold.state.money.savings).toBe(5500);
    expect(totalInvestments(sold.state)).toBe(0);
    expect(sold.state.investments).toMatchObject([{ status: 'sold', monthSold: 1, saleValueSen: 4500 }]);
    expect((await moneyRows(game)).map((row) => [row.type, row.target, row.changeSen, row.investmentId])).toEqual([
      ['investment_buy', 'savings', -5000, investmentId],
      ['investment_buy', 'investments', 5000, investmentId],
      ['investment_update', 'investments', -500, investmentId],
      ['investment_sell', 'investments', -4500, investmentId],
      ['investment_sell', 'savings', 4500, investmentId],
    ]);
    await expectRefused(game, [sell], {}, { status: 409 });
  });

  it('refuses to buy with more than the savings', async () => {
    const { game } = await addGame(db, { savingsSen: 4999 });
    await expectRefused(game, [buy], {}, notEnough('savings'));
  });

  it("refuses to touch another game's loans and investments", async () => {
    const owner = await addGame(db, { savingsSen: 5000 });
    const { state } = await apply(owner.game, [buy, vetLoan]);
    const { game } = await addGame(db, { unallocatedSen: 9000 });
    await expectRefused(game, [act('sell_investment', { investmentId: state.investments[0].id })], {}, { status: 409 });
    await expectRefused(game, [act('repay_loan', { loanId: state.loans[0].id, amountSen: 100 })], {}, { status: 409 });
  });
});

describe('savings goal', () => {
  const setGoal = (game, targetSen) => db.insert(s.savingsGoals).values({ gameId: game.id, targetSen, monthSet: 1 });

  it('gives the reward once, and stays reached when savings drop', async () => {
    const { game } = await addGame(db, { happiness: 50 });
    await setGoal(game, 10000);
    expect((await apply(game, [add('savings', 9999)], event)).goalReached).toBe(false);

    const reached = await apply(game, [add('savings', 1)], event);
    expect(reached).toMatchObject({ goalReached: true, state: { stats: { happiness: 70 }, goals: [{ monthReached: 1 }] } });
    expect(await statRows(game)).toMatchObject([{ stat: 'happiness', change: 20, reason: 'Savings goal reached!' }]);

    await apply(game, [add('savings', -5000)], event);
    const again = await apply(game, [add('savings', 5000)], event);
    expect(again).toMatchObject({ goalReached: false, state: { stats: { happiness: 70 }, goals: [{ monthReached: 1 }] } });
  });

  it('does not count money that only passes through savings to buy an investment', async () => {
    const { game } = await addGame(db);
    await setGoal(game, 10000);
    const effects = [add('savings', 10000), act('buy_investment', { optionKey: 'steady', amountSen: 5000 })];
    expect((await apply(game, effects, { type: 'budget' })).goalReached).toBe(false);
  });
});

describe('mistakes in effects', () => {
  it.each([
    ['no reason', [{ target: 'needs', change: 1 }]],
    ['an unknown target', [add('gems', 1)]],
    ['debt changed directly', [add('debt', -100)]],
    ['investments changed directly', [add('investments', 100)]],
    ['part of a sen', [add('needs', 0.5)]],
    ['text as an amount', [add('needs', '100')]],
    ['an unknown action', [act('print_money', {})]],
    ['a built-in name as an action', [act('constructor', {})]],
    ['the goal reward sent by a module', [act('reach_goal', {})]],
    ['an action without details', [{ action: 'take_loan', amount_sen: 8000, reason }]],
    ['both a target and an action', [{ ...add('needs', 1), action: 'take_loan' }]],
    ['a loan of 0', [act('take_loan', { amountBorrowedSen: 0, amountOwedSen: 0, monthlyRepaymentSen: 0 })]],
    ['a loan that owes less than was borrowed', [act('take_loan', { amountBorrowedSen: 100, amountOwedSen: 90, monthlyRepaymentSen: 30 })]],
    ['something that is not a list', null],
  ])('refuses %s', async (_name, effects) => {
    const { game } = await addGame(db);
    await expectRefused(game, effects, event, { name: 'TypeError' });
  });

  it('refuses money without a type, an unknown type, and a purchase without its item', async () => {
    const { game } = await addGame(db);
    for (const options of [undefined, { type: 'gift' }, { type: 'purchase' }, { type: 'event', itemKey: 'food' }]) {
      await expectRefused(game, [add('needs', 1)], options, { name: 'TypeError' });
    }
  });

  it('refuses to update the same holding twice', async () => {
    const { game } = await addGame(db, { savingsSen: 5000 });
    const { state } = await apply(game, [act('buy_investment', { optionKey: 'steady', amountSen: 5000 })]);
    const update = act('update_investment_value', { investmentId: state.investments[0].id, newValueSen: 5100 });
    await expectRefused(game, [update, update], {}, { name: 'TypeError' });
  });

  it('refuses a missing game and a finished game', async () => {
    await expect(apply({ id: 999999 }, [])).rejects.toMatchObject({ status: 404 });
    const { game } = await addGame(db, { currentStep: 'finished' });
    await expectRefused(game, [add('needs', 1)], event, { status: 409, message: 'This game has finished.' });
  });
});

it('keeps the money history equal to the balances', async () => {
  const { game } = await addGame(db);
  await apply(game, [add('unallocated', 100000)], { type: 'salary' });
  const { state } = await apply(
    game,
    [add('unallocated', -100000), add('needs', 40000), add('wants', 20000), add('savings', 40000), act('buy_investment', { optionKey: 'growth', amountSen: 15000 })],
    { type: 'budget' },
  );
  await apply(game, [vetLoan, add('needs', -8000)], event);
  await apply(game, [act('update_investment_value', { investmentId: state.investments[0].id, newValueSen: 16800 })]);

  const totals = await db
    .select({ target: s.transactions.target, total: sql`sum(${s.transactions.changeSen})` })
    .from(s.transactions)
    .where(eq(s.transactions.gameId, game.id))
    .groupBy(s.transactions.target);
  const now = await loadGameState(db, game.id);
  expect(Object.fromEntries(totals.map((row) => [row.target, row.total]))).toEqual({
    ...now.money,
    debt: totalDebt(now),
    investments: totalInvestments(now),
  });
});
