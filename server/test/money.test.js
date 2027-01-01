import request from 'supertest';
import { eq } from 'drizzle-orm';
import express from 'express';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { MAX_NEEDS_PERCENT, MONTHLY_SALARY_SEN, SHOP_ITEMS } from '../src/config/economy.js';
import { games, savingsGoals } from '../src/db/schema.js';
import { loadGameState } from '../src/game/state.js';
import { errorHandler } from '../src/middleware/errors.js';
import { moneyRoutes } from '../src/routes/money.js';
import { addGame, createTestDatabase } from './helpers.js';

const rm = (amount) => amount * 100;
let database, db, app, cookie, gameId;

async function newPlayer(username) {
  const details = { username, email: `${username}@example.com`, password: 'tiger-stripes' };
  await request(app).post('/api/auth/register').send(details);
  const response = await request(app).post('/api/auth/login').send(details);
  return response.headers['set-cookie'][0].split(';')[0];
}
const get = (path, as = cookie) => request(app).get(`/api/games/${gameId}${path}`).set('Cookie', as);
const post = (path, body, as = cookie) => request(app).post(`/api/games/${gameId}${path}`).set('Cookie', as).send(body);
const state = () => loadGameState(db, gameId);
const change = (values) => db.update(games).set(values).where(eq(games.id, gameId));
const split = (needs, wants, savings, investment) => ({ needs: rm(needs), wants: rm(wants), savings: rm(savings), investment });

// The real app and a real new game, which starts with RM1,000 to budget.
beforeEach(async () => {
  database = await createTestDatabase();
  db = database.db;
  app = createApp({ db, clientBuild: 'no-build-here', accounts: { appUrl: 'https://pawket.test' } });
  cookie = await newPlayer('ali');
  gameId = (await request(app).post('/api/games').set('Cookie', cookie)).body.id;
});
afterEach(() => database.close());

describe('prices', () => {
  it('keep a month of food and soap within 70% of the salary', () => {
    const price = (key) => SHOP_ITEMS.find((item) => item.key === key).priceSen;
    expect(4 * price('food') + 4 * price('soap')).toBeLessThanOrEqual((MONTHLY_SALARY_SEN * MAX_NEEDS_PERCENT) / 100);
  });

  it('never give more for the same money within one stat', () => {
    for (const item of SHOP_ITEMS) {
      const [cheapest] = SHOP_ITEMS.filter(({ stat }) => stat === item.stat).sort((a, b) => a.priceSen - b.priceSen);
      expect(item.change / item.priceSen).toBeLessThanOrEqual(cheapest.change / cheapest.priceSen);
    }
  });
});

describe('budget', () => {
  it('shows what there is to split and where it came from', async () => {
    await change({ unallocatedSen: rm(1100), needsSen: rm(30) });
    expect((await get('/budget')).body).toMatchObject({
      month: 1,
      unallocated: rm(1100),
      sources: [{ change: rm(1000), reason: expect.any(String) }, { change: rm(100), reason: "Bonus from last month's event" }],
      money: { needs: rm(30), wants: 0, savings: 0 },
      funds: [{ key: 'steady', risk: 'Low' }, { key: 'balanced', risk: 'Medium' }, { key: 'growth', risk: 'High' }],
    });
  });

  it('applies a full split and starts week 1 of care', async () => {
    await change({ needsSen: rm(50) });
    const { body } = await post('/budget', split(500, 200, 300));
    expect(body).toMatchObject({ step: 'care', week: 1, goalReached: false });
    expect(body.changes.map(({ target, change: sen }) => [target, sen])).toEqual([
      ['unallocated', -rm(1000)], ['needs', rm(500)], ['wants', rm(200)], ['savings', rm(300)],
    ]);
    expect(await state()).toMatchObject({
      step: 'care', week: 1, money: { unallocated: 0, needs: rm(550), wants: rm(200), savings: rm(300) },
    });
  });

  it('says when the split reaches the savings goal', async () => {
    await db.insert(savingsGoals).values({ gameId, targetSen: rm(300), monthSet: 1 });
    const { body } = await post('/budget', split(500, 200, 300));
    expect(body.goalReached).toBe(true);
    expect(body.changes.at(-1)).toMatchObject({ target: 'happiness', reason: 'Savings goal reached!' });
  });

  it.each([
    ['money left over', split(500, 200, 200), /RM100 left/],
    ['too much', split(500, 200, 350), /RM50 more/],
    ['a negative amount', split(1100, -100, 0), /Wants/],
    ['part of a sen', { needs: 99_999.5, wants: 0.5, savings: 0 }, /Needs/],
    ['text', { needs: '100000', wants: 0, savings: 0 }, /Needs/],
    ['a missing amount', { needs: rm(1000) }, /Wants/],
    ['an empty request', undefined, /Needs/],
  ])('rejects %s and changes nothing', async (name, body, message) => {
    const before = await state();
    const response = await post('/budget', body);
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(message);
    expect(await state()).toEqual(before);
  });

  it('refuses a second budget, even when both arrive together', async () => {
    const answers = await Promise.all([post('/budget', split(500, 200, 300)), post('/budget', split(500, 200, 300))]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect((await state()).money.needs).toBe(rm(500));
    expect((await get('/budget')).status).toBe(409);
  });
});

describe('investing in the budget', () => {
  it("buys one of Member 3's funds in the real app", async () => {
    const response = await post('/budget', split(500, 200, 200, { option: 'steady', amount: rm(100) }));
    expect(response.status).toBe(200);
    const { money, investments } = await state();
    expect(money.savings).toBe(rm(200));
    expect(investments).toMatchObject([{ optionKey: 'steady', amountInvestedSen: rm(100), status: 'active' }]);
  });

  describe('with fund rules', () => {
    // A stand-in for Member 3's rules, so these tests do not depend on them.
    const finance = {
      minInvestmentSen: rm(10),
      investmentOptions: [{ key: 'steady', name: 'Steady Fund', risk: 'Low' }],
      buyInvestment: (current, optionKey, amountSen) => ({ action: 'buy_investment', details: { optionKey, amountSen }, reason: 'Bought Steady Fund' }),
    };
    let invest;
    beforeEach(async () => {
      const { game } = await addGame(db, { unallocatedSen: rm(1000) });
      const server = express();
      server.use(express.json());
      server.use('/', moneyRoutes({ db, finance, requireUser: (req, res, next) => { req.user = { id: game.userId }; next(); } }));
      server.use(errorHandler);
      gameId = game.id;
      invest = (body) => request(server).post(`/${game.id}/budget`).send(body);
    });

    it('buys the chosen fund through Savings', async () => {
      expect((await invest(split(500, 200, 200, { option: 'steady', amount: rm(100) }))).status).toBe(200);
      const { money, investments } = await state();
      expect(money.savings).toBe(rm(200));
      expect(investments).toMatchObject([{ optionKey: 'steady', amountInvestedSen: rm(100), status: 'active' }]);
    });

    it.each([
      ['less than RM10', split(995, 0, 0, { option: 'steady', amount: rm(5) }), /RM10/],
      ['no fund', split(900, 0, 0, { amount: rm(100) }), /choose a fund/],
      ['an unknown fund', split(900, 0, 0, { option: 'gold', amount: rm(100) }), /choose a fund/],
    ])('rejects %s', async (name, body, message) => {
      const response = await invest(body);
      expect(response.status).toBe(400);
      expect(response.body.error).toMatch(message);
      expect((await state()).investments).toEqual([]);
    });
  });
});

describe('shop', () => {
  beforeEach(() => change({ currentStep: 'care', currentWeek: 2, unallocatedSen: 0, needsSen: rm(100), wantsSen: rm(100) }));
  const buy = (itemKey, week = 2) => post('/shop/buy', { itemKey, week });

  it('sells food from Needs, and says what changed and why', async () => {
    const { body } = await buy('food');
    expect(body.changes).toEqual([
      { target: 'needs', change: -rm(70), reason: 'Bought: Food' },
      { target: 'hunger', change: 10, reason: expect.any(String) },
    ]);
    expect(body.shop).toMatchObject({ money: { needs: rm(30) }, stats: { hunger: 90 }, petState: 'happy', problems: [] });
  });

  it('sells toys from Wants', async () => {
    await buy('toy');
    expect(await state()).toMatchObject({ money: { needs: rm(100), wants: rm(70) }, stats: { happiness: 87 } });
  });

  it('reports only the real change when a stat is almost full', async () => {
    await change({ hunger: 96 });
    expect((await buy('food')).body.changes[1].change).toBe(4);
  });

  it('refuses when the balance is too low, and says why', async () => {
    await change({ needsSen: rm(20) });
    const response = await buy('food');
    expect(response.status).toBe(409);
    expect(response.body.error).toBe('Food costs RM70, but you have RM20 in Needs.');
    expect(await state()).toMatchObject({ money: { needs: rm(20) }, stats: { hunger: 80 } });
  });

  it('never overspends when two purchases arrive together', async () => {
    const answers = await Promise.all([buy('food'), buy('food')]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect((await state()).money.needs).toBe(rm(30));
  });

  it('refuses an old week, unknown items and other steps', async () => {
    expect((await buy('food', 1)).status).toBe(409);
    expect((await post('/shop/buy', { itemKey: 'food' })).status).toBe(409);
    expect((await buy('car')).status).toBe(400);
    expect((await post('/shop/buy')).status).toBe(400);
    await change({ currentStep: 'event', currentWeek: null });
    expect((await buy('food')).status).toBe(409);
    expect((await get('/shop')).body.open).toBe(false);
  });
});

describe('income and spending', () => {
  it('lists the month with its totals, and adds up to the balances', async () => {
    await post('/budget', split(500, 200, 300));
    await post('/shop/buy', { itemKey: 'food', week: 1 });
    const { body } = await get('/transactions');
    expect(body).toMatchObject({ month: 1, months: [1], income: rm(1000), spending: rm(70) });
    expect(body.transactions.at(-1)).toMatchObject({ week: 1, type: 'purchase', target: 'needs', change: -rm(70) });
    for (const [target, balance] of Object.entries((await state()).money)) {
      const rows = body.transactions.filter((row) => row.target === target);
      expect(rows.reduce((total, row) => total + row.change, 0)).toBe(balance);
    }
  });

  it('shows no spending before the player spends', async () => {
    expect((await get('/transactions')).body.spending).toBe(0);
  });

  it('refuses months that were not played', async () => {
    for (const month of ['0', '2', 'x']) expect((await get(`/transactions?month=${month}`)).status).toBe(400);
  });
});

describe('access', () => {
  const calls = [['get', '/budget'], ['post', '/budget'], ['get', '/shop'], ['post', '/shop/buy'], ['get', '/transactions']];

  it('needs a login', async () => {
    for (const [method, path] of calls) expect((await (method === 'get' ? get(path, '') : post(path, {}, ''))).status).toBe(401);
  });

  it("hides another player's game", async () => {
    const siti = await newPlayer('siti');
    for (const [method, path] of calls) expect((await (method === 'get' ? get(path, siti) : post(path, {}, siti))).status).toBe(404);
  });
});
