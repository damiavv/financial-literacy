import { eq } from 'drizzle-orm';
import request from 'supertest';
import express from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { games, monthlyRecords, savingsGoals } from '../src/db/schema.js';
import { AppError, errorHandler } from '../src/middleware/errors.js';
import { evaluatePlayer } from '../src/reports/evaluation.js';
import { buildReport } from '../src/reports/report.js';
import { reportRoutes } from '../src/routes/reports.js';
import { addUser, createTestDatabase } from './helpers.js';

const SALARY = 100_000;
const months = (n, health, happiness) => Array.from({ length: n }, () => ({ health, happiness }));

describe('evaluatePlayer', () => {
  const best = { monthlySalary: SALARY, records: months(12, 100, 100), savings: SALARY, debt: 0, netWorthStart: 0, netWorthEnd: SALARY };

  it('gives full marks to a balanced player', () => {
    expect(evaluatePlayer(best)).toMatchObject({ score: 100, maxScore: 100, level: 'Thriving' });
  });

  it('does not let saving everything win (design rule 1)', () => {
    const hoarder = evaluatePlayer({ ...best, records: months(12, 0, 0), savings: SALARY * 12, netWorthEnd: SALARY * 12 });
    expect(hoarder.score).toBe(60);
    expect(hoarder.level).toBe('Growing');
  });

  it('does not let spending everything win', () => {
    expect(evaluatePlayer({ ...best, savings: 0, netWorthEnd: 0 }).score).toBe(60);
  });

  it('never goes below 0, even with heavy debt and losses', () => {
    const worst = evaluatePlayer({ ...best, records: months(12, 0, 0), savings: 0, debt: SALARY * 5, netWorthEnd: -SALARY * 5 });
    expect(worst.score).toBe(0);
    expect(worst.parts.every((p) => p.points === 0)).toBe(true);
  });

  it('gives a tip about the weakest part', () => {
    expect(evaluatePlayer({ ...best, savings: 0 }).tip).toMatch(/Savings each month/);
  });

  it('rejects missing months or salary', () => {
    expect(() => evaluatePlayer({ ...best, records: [] })).toThrow();
    expect(() => evaluatePlayer({ ...best, monthlySalary: 0 })).toThrow();
  });
});

// One finished month, as listHistory returns it. Savings grow by RM100 a month.
const monthRecord = (month, values = {}) => ({
  month, salary: SALARY, repaymentPaid: 1_000, spentNeeds: 42_000, spentWants: 12_000, addedToSavings: 40_000, invested: 5_000,
  savingsBalance: month * 10_000, investmentsValue: 5_000, debtOwed: 2_000, unallocated: 3_000,
  netWorth: month * 10_000 + 3_000, health: 90, happiness: 70, ...values,
});
const history = (n) => Array.from({ length: n }, (_, i) => monthRecord(i + 1));

describe('buildReport', () => {
  const input = { records: history(24), monthlySalary: SALARY, goal: null };

  it('covers only the last 12 months in a yearly report', () => {
    expect(buildReport('yearly', input)).toMatchObject({
      year: 2, fromMonth: 13, toMonth: 24,
      totals: { salary: 1_200_000, needs: 504_000, wants: 144_000, savings: 480_000, invested: 60_000, repayments: 12_000 },
      netWorthStart: 126_000, netWorthChange: 120_000,
      averages: { health: 90, happiness: 70 },
    });
  });

  it('covers the whole game in a final report', () => {
    const report = buildReport('final', input);
    expect(report).toMatchObject({ year: null, fromMonth: 1, toMonth: 24, netWorthStart: 0 });
    expect(report.totals.salary).toBe(SALARY * 24);
  });

  it('counts money that is not budgeted yet', () => {
    expect(buildReport('final', input).closing).toEqual({
      savings: 240_000, investments: 5_000, debt: 2_000, unallocated: 3_000, netWorth: 246_000,
    });
  });

  it('refuses a yearly report in the middle of a year, and a report with no months', () => {
    expect(() => buildReport('yearly', { ...input, records: history(5) })).toThrow();
    expect(() => buildReport('final', { ...input, records: [] })).toThrow();
  });
});

describe('the report routes', () => {
  let database, db, app, ana, ben;

  // Stands in for the login check, which has its own tests.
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
    app.use('/api/games/:gameId', reportRoutes({ db, requireUser }));
    app.use(errorHandler);
  });
  afterAll(() => database.close());
  beforeEach(async () => {
    ana = await addUser(db);
    ben = await addUser(db);
  });

  async function playedGame(month, currentStep, currentWeek = null) {
    const [game] = await db.insert(games).values({
      userId: ana.id, currentMonth: month, currentStep, currentWeek, savingsSen: 120_000, hunger: 80, cleanliness: 80, happiness: 80, health: 90,
    }).returning();
    await db.insert(monthlyRecords).values(Array.from({ length: month }, (_, i) => ({
      gameId: game.id, month: i + 1, salarySen: SALARY, repaymentSen: 0, spentNeedsSen: 40_000, spentWantsSen: 10_000, addedSavingsSen: 50_000,
      investedSen: 0, unallocatedSen: 0, savingsSen: (i + 1) * 10_000, investmentsValueSen: 0, debtOwedSen: 0, goalReached: false,
      hunger: 80, cleanliness: 80, happiness: 80, health: 90, closedAt: new Date(),
    })));
    return game.id;
  }
  const open = (id, type, user = ana) => request(app).get(`/api/games/${id}/reports/${type}`).set('test-user', String(user?.id ?? ''));

  it('sends the yearly report with the goal and the evaluation', async () => {
    const id = await playedGame(12, 'result');
    await db.insert(savingsGoals).values({ gameId: id, targetSen: 110_000, monthSet: 2, monthReached: 11 });
    const { status, body } = await open(id, 'yearly');
    expect(status).toBe(200);
    expect(body).toMatchObject({
      type: 'yearly', year: 1, fromMonth: 1, toMonth: 12,
      totals: { salary: 1_200_000 }, closing: { savings: 120_000, netWorth: 120_000 },
      goal: { target: 110_000, reached: true, monthReached: 11 },
      evaluation: { score: 94, maxScore: 100, level: 'Thriving' },
    });
    expect(body.records).toHaveLength(12);
    expect(body.evaluation.parts.map(({ id: part, points }) => [part, points])).toEqual([
      ['health', 18], ['happiness', 16], ['cushion', 20], ['debt', 20], ['growth', 20],
    ]);
  });

  it('sends the final report for the whole game, only once it is finished', async () => {
    const id = await playedGame(24, 'result');
    expect((await open(id, 'yearly')).body).toMatchObject({ year: 2, fromMonth: 13 });
    expect((await open(id, 'final')).status).toBe(409);

    await db.update(games).set({ currentStep: 'finished' }).where(eq(games.id, id));
    expect((await open(id, 'final')).body).toMatchObject({ type: 'final', year: null, fromMonth: 1, toMonth: 24, goal: null });
    expect((await open(id, 'yearly')).status).toBe(409);
  });

  it.each([[11, 'result'], [12, 'event'], [12, 'care', 4], [13, 'budget']])('refuses a yearly report in month %i during %s', async (month, step, week) => {
    const response = await open(await playedGame(month, step, week), 'yearly');
    expect([response.status, response.body]).toEqual([409, { error: 'Your yearly report is ready after every 12th month.' }]);
  });

  it("refuses another player's game, and a player who is not logged in", async () => {
    const id = await playedGame(12, 'result');
    for (const type of ['yearly', 'final']) {
      expect((await open(id, type, ben)).status).toBe(404);
      expect((await open(id, type, null)).status).toBe(401);
    }
  });
});
