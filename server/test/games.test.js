import { eq } from 'drizzle-orm';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as s from '../src/db/schema.js';
import { toGameView } from '../src/game/games.js';
import { AppError, errorHandler } from '../src/middleware/errors.js';
import { gameRoutes } from '../src/routes/games.js';
import { addUser, createTestDatabase } from './helpers.js';

let database;
let db;
let app;
let ana;
let ben;

// Stands in for Member 2's login check.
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
  app.use('/api/games', gameRoutes({ db, requireUser }));
  app.use(errorHandler);
});
afterAll(() => database.close());
beforeEach(async () => {
  ana = await addUser(db);
  ben = await addUser(db);
});

const send = (method, path, user) => request(app)[method](`/api/games${path}`).set('test-user', String(user?.id ?? ''));

const newGame = {
  id: expect.any(Number),
  month: 1,
  step: 'budget',
  week: null,
  yearlyReportDue: false,
  stats: { hunger: 80, cleanliness: 80, happiness: 80, health: 90 },
  petState: 'happy',
  problems: [],
  money: { unallocated: 100000, needs: 0, wants: 0, savings: 0 },
};

describe('starting a game', () => {
  it('starts month 1 with the salary, and records it once', async () => {
    const response = await send('post', '', ana);
    expect(response.status).toBe(201);
    expect(response.body).toEqual(newGame);

    const { id } = response.body;
    expect((await send('get', `/${id}`, ana)).body).toEqual(response.body);
    await send('get', `/${id}`, ana);
    const history = await db.select().from(s.transactions).where(eq(s.transactions.gameId, id));
    expect(history).toMatchObject([{ type: 'salary', target: 'unallocated', changeSen: 100000 }]);
    expect(await db.select().from(s.monthlyRecords).where(eq(s.monthlyRecords.gameId, id))).toMatchObject([{ month: 1, closedAt: null }]);
  });

  it('ignores an owner, money or stats sent by the player', async () => {
    const response = await send('post', '', ana).send({ userId: ben.id, unallocatedSen: 999999, money: { savings: 5 }, health: 1 });
    expect(response.body).toEqual(newGame);
    expect((await send('get', '', ben)).body).toEqual({ games: [] });
  });
});

describe('the pet state', () => {
  it('is sent with every problem when loading and listing games', async () => {
    const { id } = (await send('post', '', ana)).body;
    await db.update(s.games).set({ hunger: 30, cleanliness: 30 }).where(eq(s.games.id, id));
    const pet = { petState: 'hungry', problems: ['hungry', 'dirty'] };
    expect((await send('get', `/${id}`, ana)).body).toMatchObject(pet);
    expect((await send('get', '', ana)).body.games).toMatchObject([pet]);
  });
});

describe('listing games', () => {
  it("shows only the player's own games, the last played first", async () => {
    expect((await send('get', '', ana)).body).toEqual({ games: [] });
    const first = (await send('post', '', ana)).body;
    const second = (await send('post', '', ana)).body;
    await send('post', '', ben);
    await db.update(s.games).set({ updatedAt: new Date(Date.now() + 60_000) }).where(eq(s.games.id, first.id));
    expect((await send('get', '', ana)).body).toEqual({ games: [first, second] });
  });
});

describe('starting the next month', () => {
  const nextMonth = (id, user = ana) => send('post', `/${id}/next-month`, user);
  const at = async (values) => {
    const { id } = (await send('post', '', ana)).body;
    await db.update(s.games).set({ currentStep: 'result', unallocatedSen: 0, ...values }).where(eq(s.games.id, id));
    return id;
  };
  const addLoan = (gameId, owed, monthly) => db.insert(s.loans).values({
    gameId, amountBorrowedSen: 10000, amountOwedSen: owed, monthlyRepaymentSen: monthly, monthTaken: 1, reason: 'Vet',
  });
  const monthsOf = (id) => db.select().from(s.monthlyRecords).where(eq(s.monthlyRecords.gameId, id));

  it('adds the salary to a new month, and keeps a bonus, leftover money and stats', async () => {
    const id = await at({ unallocatedSen: 5000, needsSen: 3000, wantsSen: 2000, savingsSen: 7000, hunger: 45 });
    const response = await nextMonth(id);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      ...newGame, id, month: 2, petState: 'happy', stats: { ...newGame.stats, hunger: 45 },
      money: { unallocated: 105000, needs: 3000, wants: 2000, savings: 7000 },
    });
    expect((await send('get', `/${id}`, ana)).body).toEqual(response.body);

    const months = await monthsOf(id);
    expect(months.map(({ month }) => month)).toEqual([1, 2]);
    const rows = await db.select().from(s.transactions).where(eq(s.transactions.monthlyRecordId, months[1].id));
    expect(rows).toMatchObject([{ type: 'salary', target: 'unallocated', changeSen: 100000, week: null }]);
  });

  it('takes loan repayments after the salary, and closes a loan with its last one', async () => {
    const id = await at();
    await addLoan(id, 11000, 3666);
    await addLoan(id, 3668, 3666);
    expect((await nextMonth(id)).body.money.unallocated).toBe(100000 - 3666 - 3668);
    const loans = await db.select().from(s.loans).where(eq(s.loans.gameId, id));
    expect(loans).toMatchObject([{ amountOwedSen: 7334, status: 'active' }, { amountOwedSen: 0, status: 'paid' }]);
  });

  it('keeps playing after a yearly report', async () => {
    const id = await at({ currentMonth: 12 });
    expect((await nextMonth(id)).body).toMatchObject({ month: 13, step: 'budget', yearlyReportDue: false });
  });

  it('pays once when the player clicks twice', async () => {
    const id = await at();
    const results = await Promise.all([nextMonth(id), nextMonth(id)]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect((await send('get', `/${id}`, ana)).body).toMatchObject({ month: 2, money: { unallocated: 100000 } });
    expect(await monthsOf(id)).toHaveLength(2);
  });

  it.each([
    ['budget', null, 'This month is not over yet.'],
    ['care', 4, 'This month is not over yet.'],
    ['event', null, 'This month is not over yet.'],
    ['finished', null, 'This game has finished.'],
  ])('refuses during %s, and changes nothing', async (currentStep, currentWeek, error) => {
    const id = await at({ currentStep, currentWeek });
    const before = (await send('get', `/${id}`, ana)).body;
    const response = await nextMonth(id);
    expect([response.status, response.body]).toEqual([409, { error }]);
    expect((await send('get', `/${id}`, ana)).body).toEqual(before);
    expect(await monthsOf(id)).toHaveLength(1);
  });

  it("refuses another player's game", async () => {
    const id = await at();
    expect((await nextMonth(id, ben)).status).toBe(404);
    expect((await send('get', `/${id}`, ana)).body.month).toBe(1);
  });
});

describe('finishing a game', () => {
  async function gameAt(month, currentStep, currentWeek = null) {
    const { id } = (await send('post', '', ana)).body;
    await db.update(s.games).set({ currentMonth: month, currentStep, currentWeek }).where(eq(s.games.id, id));
    return (await send('get', `/${id}`, ana)).body;
  }

  it.each([12, 24])('finishes after the yearly report of month %i, and changes nothing else', async (month) => {
    const game = await gameAt(month, 'result');
    const response = await send('post', `/${game.id}/finish`, ana);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ...game, step: 'finished', yearlyReportDue: false });
    expect((await send('get', `/${game.id}`, ana)).body).toEqual(response.body);
  });

  it.each([
    [1, 'result'],
    [11, 'result'],
    [12, 'budget'],
    [12, 'care', 4],
    [12, 'event'],
  ])('refuses in month %i during %s', async (month, step, week) => {
    const game = await gameAt(month, step, week);
    const response = await send('post', `/${game.id}/finish`, ana);
    expect([response.status, response.body]).toEqual([409, { error: 'You can finish the game after a yearly report.' }]);
    expect((await send('get', `/${game.id}`, ana)).body).toEqual(game);
  });

  it('refuses a second click', async () => {
    const { id } = await gameAt(12, 'result');
    const finish = () => send('post', `/${id}/finish`, ana);
    const results = await Promise.all([finish(), finish()]);
    expect(results.map((response) => response.status).sort()).toEqual([200, 409]);
  });

  it("refuses another player's game", async () => {
    const game = await gameAt(12, 'result');
    expect((await send('post', `/${game.id}/finish`, ben)).status).toBe(404);
    expect((await send('get', `/${game.id}`, ana)).body).toEqual(game);
  });
});

describe('deleting a game', () => {
  it('deletes the game and its history, and keeps the others', async () => {
    const { id } = (await send('post', '', ana)).body;
    const kept = (await send('post', '', ana)).body;
    const response = await send('delete', `/${id}`, ana);
    expect(response.status).toBe(204);
    expect((await send('get', `/${id}`, ana)).status).toBe(404);
    expect((await send('delete', `/${id}`, ana)).status).toBe(404);
    expect(await db.select().from(s.transactions).where(eq(s.transactions.gameId, id))).toEqual([]);
    expect((await send('get', '', ana)).body.games).toEqual([kept]);
  });
});

describe('access', () => {
  it("answers the same for another player's game, a missing game and a bad id", async () => {
    const game = (await send('post', '', ana)).body;
    for (const method of ['get', 'delete']) {
      for (const id of [game.id, 999999, 0, -1, 1.5, 'abc', '1 or 1=1', '9'.repeat(30)]) {
        const response = await send(method, `/${encodeURIComponent(id)}`, ben);
        expect([response.status, response.body]).toEqual([404, { error: "We couldn't find that game." }]);
      }
    }
    expect((await send('get', `/${game.id}`, ana)).body).toEqual(game);
  });

  it.each([['get', ''], ['post', ''], ['get', '/1'], ['post', '/1/next-month'], ['post', '/1/finish'], ['delete', '/1']])('refuses %s %s without a login', async (method, path) => {
    expect((await send(method, path)).status).toBe(401);
  });
});

it.each([
  [12, 'result', true],
  [24, 'result', true],
  [11, 'result', false],
  [12, 'event', false],
  [12, 'finished', false],
])('month %i in the %s step: yearly report due is %s', (month, step, due) => {
  expect(toGameView({ month, step, stats: newGame.stats }).yearlyReportDue).toBe(due);
});
