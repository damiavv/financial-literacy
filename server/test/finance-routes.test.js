import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { investments, loans, savingsGoals } from '../src/db/schema.js';
import { AppError, errorHandler } from '../src/middleware/errors.js';
import { financeRoutes } from '../src/routes/finance.js';
import { addGame, addUser, createTestDatabase } from './helpers.js';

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
  app.use('/api/games/:gameId/finance', financeRoutes({ db, requireUser }));
  app.use(errorHandler);
  ana = await addUser(db);
  ben = await addUser(db);
});
afterAll(() => database.close());

const getFinance = (gameId, user) => request(app).get(`/api/games/${gameId}/finance`).set('test-user', String(user.id));

it('sends the totals, the next repayment and the goal', async () => {
  const { game } = await addGame(db, { userId: ana.id, savingsSen: 60000, unallocatedSen: 10000 });
  const loan = { gameId: game.id, amountBorrowedSen: 8000, monthlyRepaymentSen: 2933, monthTaken: 1, reason: 'Borrowed for the vet' };
  await db.insert(loans).values([{ ...loan, amountOwedSen: 8800 }, { ...loan, amountOwedSen: 0, status: 'paid' }]);
  await db.insert(investments).values({ gameId: game.id, optionKey: 'steady', amountInvestedSen: 5000, currentValueSen: 5025, monthStarted: 1 });
  await db.insert(savingsGoals).values({ gameId: game.id, targetSen: 200000, monthSet: 1 });

  const response = await getFinance(game.id, ana);
  expect(response.status).toBe(200);
  expect(response.body).toEqual({
    savings: 60000, unallocated: 10000, totalInvestments: 5025, totalDebt: 8800, nextRepayment: 2933, netWorth: 66225,
    goal: { target: 200000, saved: 60000, percent: 30, reached: false, monthReached: null },
  });
});

it('works for a new game with no goal or loans', async () => {
  const { game } = await addGame(db, { userId: ana.id });
  expect((await getFinance(game.id, ana)).body).toEqual({
    savings: 0, unallocated: 0, totalInvestments: 0, totalDebt: 0, nextRepayment: 0, netWorth: 0, goal: null,
  });
});

it("refuses another player's game, and a player who is not logged in", async () => {
  const { game } = await addGame(db, { userId: ana.id });
  expect((await getFinance(game.id, ben)).status).toBe(404);
  expect((await request(createApp({ db })).get(`/api/games/${game.id}/finance`)).status).toBe(401);
});
