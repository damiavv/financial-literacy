import { eq } from 'drizzle-orm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { seedEvents } from '../src/db/seed.js';
import { transactions } from '../src/db/schema.js';
import { loadGameState, totalDebt, totalInvestments } from '../src/game/state.js';
import { createTestDatabase } from './helpers.js';

// Plays whole games through the real app, from registration to "Finish game", so every module is
// tested together. Events and fund results are random: these checks must hold for any of them.
const SALARY = 100_000;
const MAX_REPAYMENTS = 30_000;

let database, db, app;
beforeAll(async () => {
  database = await createTestDatabase();
  db = database.db;
  await seedEvents(db);
  app = createApp({ db, clientBuild: 'no-build-here' });
});
afterAll(() => database.close());

async function logIn(username) {
  const details = { username, email: `${username}@example.com`, password: 'tiger-stripes' };
  expect((await request(app).post('/api/auth/register').send(details)).status).toBe(201);
  const response = await request(app).post('/api/auth/login').send(details);
  const cookie = response.headers['set-cookie'][0].split(';')[0];
  return async (method, path, body) => {
    const answer = await request(app)[method](`/api/games${path}`).set('Cookie', cookie).send(body);
    expect([path, answer.status, answer.body.error]).toEqual([path, path === '' ? 201 : 200, undefined]);
    return answer.body;
  };
}

// Every sen must be explained by the money history.
async function checkMoneyMatchesHistory(gameId) {
  const state = await loadGameState(db, gameId);
  const totals = { unallocated: 0, needs: 0, wants: 0, savings: 0, debt: 0, investments: 0 };
  for (const row of await db.select().from(transactions).where(eq(transactions.gameId, gameId))) totals[row.target] += row.changeSen;
  expect(totals).toEqual({ ...state.money, debt: totalDebt(state), investments: totalInvestments(state) });
}

const isLoan = ({ note }) => note !== undefined;
const PLAYERS = [
  {
    name: 'careful',
    months: 24,
    split: (total) => ({ needs: 42_000, wants: 12_000, savings: total - 59_000, investment: { option: 'growth', amount: 5_000 } }),
    items: ['food', 'soap', 'toy'],
    choose: (choices) => choices[0],
  },
  {
    name: 'saves_all',
    months: 12,
    split: (total) => ({ needs: 0, wants: 0, savings: total, investment: null }),
    items: [],
    choose: (choices) => choices.find(({ free }) => free),
  },
  {
    name: 'spends_all',
    months: 12,
    split: (total) => ({ needs: 0, wants: total, savings: 0, investment: null }),
    items: ['toy', 'accessory'],
    choose: (choices) => choices.find(isLoan) ?? choices[0],
  },
];

describe('a whole game', () => {
  it.each(PLAYERS)('a player who is $name can play $months months and finish', async ({ name, months, split, items, choose }) => {
    const send = await logIn(name);
    let game = await send('post', '');
    const path = `/${game.id}`;

    for (let month = 1; month <= months; month += 1) {
      expect(game).toMatchObject({ month, step: 'budget', week: null });
      // Loan repayments always leave enough of the salary for basic needs.
      expect(game.money.unallocated).toBeGreaterThanOrEqual(SALARY - MAX_REPAYMENTS);

      await send('post', `${path}/budget`, split(game.money.unallocated));
      for (const week of [1, 2, 3, 4]) {
        for (const itemKey of items) {
          const { money } = await send('get', path);
          if (money[itemKey === 'food' || itemKey === 'soap' ? 'needs' : 'wants'] >= 7_000) await send('post', `${path}/shop/buy`, { itemKey, week });
        }
        await send('post', `${path}/care/end-week`, { week });
      }

      const { choices } = await send('get', `${path}/event`);
      const open = choices.filter(({ available }) => available);
      expect(open.some(({ free }) => free)).toBe(true);
      const result = await send('post', `${path}/event/choose`, { choiceId: choose(open).id });
      expect(result.yearlyReportDue).toBe(month % 12 === 0);
      await checkMoneyMatchesHistory(game.id);
      if (result.yearlyReportDue) {
        const report = await send('get', `${path}/reports/yearly`);
        expect(report).toMatchObject({ year: month / 12, toMonth: month, totals: { salary: 12 * SALARY } });
      }

      if (month < months) game = await send('post', `${path}/next-month`);
    }

    const { records } = await send('get', `${path}/finance/history`);
    expect(records.map(({ month, salary }) => [month, salary])).toEqual(Array.from({ length: months }, (_, i) => [i + 1, SALARY]));
    expect((await send('post', `${path}/finish`)).step).toBe('finished');

    const report = await send('get', `${path}/reports/final`);
    const { debt, ...owned } = { ...report.closing, netWorth: 0 };
    expect(report.closing.netWorth).toBe(Object.values(owned).reduce((total, amount) => total + amount, 0) - debt);
  }, 120_000);
});
