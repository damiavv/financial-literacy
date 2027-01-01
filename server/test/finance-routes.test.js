import express from 'express';
import request from 'supertest';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { games, investments, loans, monthlyRecords, savingsGoals, transactions } from '../src/db/schema.js';
import { investing } from '../src/finance/investments.js';
import { AppError, errorHandler } from '../src/middleware/errors.js';
import { financeRoutes } from '../src/routes/finance.js';
import { moneyRoutes } from '../src/routes/money.js';
import { addGame, addUser, createTestDatabase } from './helpers.js';

const rm = (amount) => Math.round(amount * 100);
let database, db, app, ana, ben;

function requireUser(req, res, next) {
  const id = Number(req.get('test-user'));
  if (!id) throw new AppError(401, 'Please log in.');
  req.user = { id, role: 'player' };
  next();
}

beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
  app = express();
  app.use(express.json());
  app.use('/api/games/:gameId', financeRoutes({ db, requireUser }));
  app.use('/api/games', moneyRoutes({ db, requireUser, finance: investing }));
  app.use(errorHandler);
});
afterAll(() => database.close());
beforeEach(async () => { [ana, ben] = [await addUser(db), await addUser(db)]; });

const send = (method, path, body, user = ana) => request(app)[method](`/api/games/${path}`).set('test-user', String(user.id)).send(body);
const startGame = async (values) => (await addGame(db, { userId: ana.id, ...values })).game.id;
const goalsOf = (gameId) => db.select().from(savingsGoals).where(eq(savingsGoals.gameId, gameId));
const addHolding = async (gameId, values) => (await db.insert(investments)
  .values({ gameId, optionKey: 'growth', amountInvestedSen: rm(100), currentValueSen: rm(112), monthStarted: 1, ...values }).returning())[0].id;
// Moves a game to a later month's budget.
async function goToMonth(gameId, month) {
  await db.insert(monthlyRecords).values({ gameId, month });
  await db.update(games).set({ currentMonth: month }).where(eq(games.id, gameId));
}

describe('the finance overview', () => {
  it('sends the totals, goal, loans, holdings and funds', async () => {
    const id = await startGame({ savingsSen: rm(600), unallocatedSen: rm(100) });
    const loan = { gameId: id, amountBorrowedSen: rm(80), monthlyRepaymentSen: 2933, monthTaken: 1, reason: 'Borrowed for the vet' };
    await db.insert(loans).values([{ ...loan, amountOwedSen: rm(88) }, { ...loan, amountOwedSen: 0, status: 'paid' }]);
    const active = await addHolding(id);
    const sold = await addHolding(id, { status: 'sold', monthSold: 1, saleValueSen: rm(95), currentValueSen: rm(95) });
    await db.insert(savingsGoals).values({ gameId: id, targetSen: rm(2000), monthSet: 1 });

    const { status, body } = await send('get', `${id}/finance`);
    expect(status).toBe(200);
    expect(body).toMatchObject({
      month: 1, step: 'budget', savings: rm(600), unallocated: rm(100), totalInvestments: rm(112), totalDebt: rm(88),
      nextRepayment: 2933, netWorth: rm(724),
      goal: { target: rm(2000), saved: rm(600), percent: 30, reached: false, monthReached: null },
      goalRange: { min: rm(1000), max: rm(3000) }, lockMonths: 3,
    });
    expect(body.loans).toEqual([{ id: expect.any(Number), reason: 'Borrowed for the vet', borrowed: rm(80), owed: rm(88), nextRepayment: 2933 }]);
    expect(body.investments).toEqual([
      { id: active, name: 'Growth Fund', invested: rm(100), value: rm(112), monthStarted: 1, monthSold: null, sold: false, sellableFrom: 4, locked: true },
      { id: sold, name: 'Growth Fund', invested: rm(100), value: rm(95), monthStarted: 1, monthSold: 1, sold: true, sellableFrom: 4, locked: false },
    ]);
    expect(body.funds.map(({ name, risk }) => [name, risk])).toEqual([['Steady Fund', 'Low'], ['Balanced Fund', 'Medium'], ['Growth Fund', 'High']]);
  });

  it('works for a new game with no goal, loans or investments', async () => {
    expect((await send('get', `${await startGame()}/finance`)).body).toMatchObject({
      savings: 0, totalInvestments: 0, totalDebt: 0, nextRepayment: 0, netWorth: 0, goal: null, loans: [], investments: [],
    });
  });
});

describe('the savings goal', () => {
  it('sets a goal, then changes the same one', async () => {
    const id = await startGame();
    const first = await send('put', `${id}/finance/goal`, { target: rm(1500) });
    expect([first.status, first.body.goal]).toEqual([200, { target: rm(1500), saved: 0, percent: 0, reached: false, monthReached: null }]);
    await send('put', `${id}/finance/goal`, { target: rm(2500) });
    expect(await goalsOf(id)).toMatchObject([{ targetSen: rm(2500), monthSet: 1, monthReached: null }]);
  });

  it('adds a new goal after reaching one, and keeps the old one', async () => {
    const id = await startGame({ savingsSen: rm(1000) });
    await db.insert(savingsGoals).values({ gameId: id, targetSen: rm(1000), monthSet: 1, monthReached: 1 });
    expect((await send('put', `${id}/finance/goal`, { target: rm(1500) })).body).toEqual({ error: 'Choose a goal from RM2,000 to RM4,000.' });
    expect((await send('put', `${id}/finance/goal`, { target: rm(2000) })).status).toBe(200);
    expect((await goalsOf(id)).map(({ targetSen, monthReached }) => [targetSen, monthReached])).toEqual([[rm(1000), 1], [rm(2000), null]]);
  });

  it.each([rm(999), rm(3001), -5, 150000.5, '200000', null, undefined])('refuses a target of %j', async (target) => {
    const id = await startGame();
    expect((await send('put', `${id}/finance/goal`, { target })).status).toBe(400);
    expect(await goalsOf(id)).toEqual([]);
  });

  it('can only be set while budgeting', async () => {
    const id = await startGame({ currentStep: 'care', currentWeek: 1 });
    expect((await send('put', `${id}/finance/goal`, { target: rm(2000) })).status).toBe(409);
    expect(await goalsOf(id)).toEqual([]);
  });

  it('makes one goal from two requests at the same time', async () => {
    const id = await startGame();
    await Promise.all([rm(1500), rm(2000)].map((target) => send('put', `${id}/finance/goal`, { target })));
    expect(await goalsOf(id)).toHaveLength(1);
  });
});

describe('investing', () => {
  it('buys a fund in the budget, and sells it into Savings from month 4', async () => {
    const id = await startGame({ unallocatedSen: rm(1000) });
    expect((await send('get', `${id}/budget`)).body).toMatchObject({ minInvestment: rm(10), funds: [{ key: 'steady' }, { key: 'balanced' }, { key: 'growth' }] });
    const split = { needs: rm(500), wants: rm(100), savings: rm(300), investment: { option: 'growth', amount: rm(100) } };
    expect((await send('post', `${id}/budget`, split)).status).toBe(200);

    const { investments: [holding], savings } = (await send('get', `${id}/finance`)).body;
    expect([holding.value, savings]).toEqual([rm(100), rm(300)]);
    await db.update(investments).set({ currentValueSen: rm(112) }).where(eq(investments.id, holding.id));
    await db.update(games).set({ currentStep: 'budget', currentWeek: null }).where(eq(games.id, id));

    await goToMonth(id, 3);
    const early = await send('post', `${id}/investments/${holding.id}/sell`);
    expect([early.status, early.body.error]).toEqual([409, 'This investment is locked. You can sell it from month 4.']);

    await goToMonth(id, 4);
    const { status, body } = await send('post', `${id}/investments/${holding.id}/sell`);
    expect(status).toBe(200);
    expect(body).toMatchObject({ goalReached: false, finance: { savings: rm(412), totalInvestments: 0, investments: [{ sold: true, monthSold: 4, value: rm(112) }] } });
    const reason = 'Sold Growth Fund: you put in RM100 and got back RM112';
    expect(body.changes).toEqual([{ target: 'investments', change: -rm(112), reason }, { target: 'savings', change: rm(112), reason }]);
  });

  it('sells once after a double click', async () => {
    const id = await startGame();
    const holding = await addHolding(id);
    await goToMonth(id, 4);
    const results = await Promise.all([1, 2].map(() => send('post', `${id}/investments/${holding}/sell`)));
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect((await send('get', `${id}/finance`)).body.savings).toBe(rm(112));
  });

  it('says when selling reaches the savings goal', async () => {
    const id = await startGame({ savingsSen: rm(950), happiness: 50 });
    await db.insert(savingsGoals).values({ gameId: id, targetSen: rm(1000), monthSet: 1 });
    const holding = await addHolding(id);
    await goToMonth(id, 4);
    const { body } = await send('post', `${id}/investments/${holding}/sell`);
    expect(body).toMatchObject({ goalReached: true, finance: { goal: { reached: true, monthReached: 4 } } });
    expect(body.changes.at(-1)).toEqual({ target: 'happiness', change: 20, reason: 'Savings goal reached!' });
  });

  it("cannot sell another game's investment, or one that does not exist", async () => {
    const other = await addHolding(await startGame());
    const id = await startGame();
    await goToMonth(id, 4);
    for (const holding of [other, 999999, 'abc']) expect((await send('post', `${id}/investments/${holding}/sell`)).status).toBe(404);
    expect(await db.select().from(transactions).where(eq(transactions.gameId, id))).toEqual([]);
  });
});

it('sends closed months for the charts, oldest first', async () => {
  const id = await startGame();
  const snapshot = {
    salarySen: rm(1000), repaymentSen: 2933, spentNeedsSen: rm(420), spentWantsSen: rm(120), addedSavingsSen: rm(300), investedSen: rm(100),
    unallocatedSen: rm(20), savingsSen: rm(300), investmentsValueSen: rm(112), debtOwedSen: rm(88), goalTargetSen: rm(2000), goalReached: false,
    hunger: 80, cleanliness: 79, happiness: 78, health: 77, closedAt: new Date(),
  };
  await db.update(monthlyRecords).set({ ...snapshot, goalTargetSen: null }).where(eq(monthlyRecords.gameId, id));
  await db.insert(monthlyRecords).values([{ gameId: id, month: 3 }, { gameId: id, month: 2, ...snapshot }]);
  const { records } = (await send('get', `${id}/finance/history`)).body;
  expect(records.map(({ month, goalPercent }) => [month, goalPercent])).toEqual([[1, null], [2, 15]]); // month 3 is still being played
  expect(records[1]).toEqual({
    month: 2, salary: rm(1000), repaymentPaid: 2933, spentNeeds: rm(420), spentWants: rm(120), addedToSavings: rm(300), invested: rm(100),
    savingsBalance: rm(300), unallocated: rm(20), investmentsValue: rm(112), debtOwed: rm(88), netWorth: rm(324),
    goalPercent: 15, goalReached: false, hunger: 80, cleanliness: 79, happiness: 78, health: 77,
  });
});

describe('access', () => {
  const ROUTES = [['get', 'finance'], ['get', 'finance/history'], ['put', 'finance/goal'], ['post', 'investments/1/sell']];

  it.each(ROUTES)("%s %s refuses another player's game, and a player who is not logged in", async (method, path) => {
    const id = await startGame();
    expect((await send(method, `${id}/${path}`, { target: rm(2000) }, ben)).status).toBe(404);
    expect((await request(createApp({ db }))[method](`/api/games/${id}/${path}`).send({})).status).toBe(401);
    expect(await goalsOf(id)).toEqual([]);
  });
});
