import { asc, eq } from 'drizzle-orm';
import express from 'express';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { seedEvents } from '../src/db/seed.js';
import { eventHistory, events, games, monthlyRecords, statChanges } from '../src/db/schema.js';
import { loadGameState } from '../src/game/state.js';
import { AppError, errorHandler } from '../src/middleware/errors.js';
import { careRoutes } from '../src/routes/care.js';
import { addGame, addUser, createTestDatabase } from './helpers.js';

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
  await seedEvents(db);
  app = express();
  app.use(express.json());
  app.use('/api/games/:gameId/care', careRoutes({ db, requireUser }));
  app.use(errorHandler);
});
afterAll(() => database.close());
beforeEach(async () => {
  ana = await addUser(db);
  ben = await addUser(db);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.update(events).set({ isActive: true });
});

const startCare = async (values) => (await addGame(db, { userId: ana.id, currentStep: 'care', currentWeek: 1, ...values })).game.id;
const endWeek = (gameId, week, user = ana) => request(app).post(`/api/games/${gameId}/care/end-week`).set('test-user', String(user?.id ?? '')).send({ week });
const eventsOf = (gameId) => db.select().from(eventHistory).where(eq(eventHistory.gameId, gameId)).orderBy(asc(eventHistory.id));
const statRows = (gameId) => db.select().from(statChanges).where(eq(statChanges.gameId, gameId)).orderBy(asc(statChanges.id));

describe('ending a week', () => {
  it('applies the drop, then the health check, and moves to the next week', async () => {
    const id = await startCare();
    const response = await endWeek(id, 1);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      game: {
        id, month: 1, step: 'care', week: 2, yearlyReportDue: false,
        stats: { hunger: 70, cleanliness: 72, happiness: 73, health: 94 },
        petState: 'happy', problems: [],
        money: { unallocated: 0, needs: 0, wants: 0, savings: 0 },
      },
      statChanges: [['hunger', -10], ['cleanliness', -8], ['happiness', -7], ['health', 4]]
        .map(([target, change]) => ({ target, change, reason: expect.any(String) })),
    });
    expect(await loadGameState(db, id)).toMatchObject({ step: 'care', week: 2, stats: response.body.game.stats });
    expect(await eventsOf(id)).toEqual([]);
  });

  it('checks the stats after the drop, and saves each reason with the week that ended', async () => {
    const id = await startCare({ currentWeek: 3, hunger: 45 }); // 45 is fine, but 35 is hungry
    const { body } = await endWeek(id, 3);
    expect(body.game).toMatchObject({ week: 4, petState: 'hungry', problems: ['hungry'], stats: { hunger: 35, happiness: 68, health: 87 } });
    const rows = await statRows(id);
    expect(rows.map(({ week, stat, change }) => [week, stat, change])).toEqual([
      [3, 'hunger', -10], [3, 'cleanliness', -8], [3, 'happiness', -7], [3, 'health', -3], [3, 'happiness', -5],
    ]);
    expect(rows.map(({ reason }) => reason)).toEqual(body.statChanges.map(({ reason }) => reason));
  });
});

describe('ending week 4', () => {
  it('saves one event for the month and moves to the event step', async () => {
    const id = await startCare();
    for (const week of [1, 2, 3]) expect((await endWeek(id, week)).body.game.week).toBe(week + 1);
    const { body } = await endWeek(id, 4);
    expect(body.game).toMatchObject({ step: 'event', week: null, stats: { hunger: 40, cleanliness: 48, happiness: 52, health: 100 } });

    const history = await eventsOf(id);
    expect(history).toMatchObject([{ choiceId: null, chosenAt: null }]);
    expect((await endWeek(id, 4)).status).toBe(409);
    expect(await eventsOf(id)).toEqual(history);
  });

  it('does not repeat an event the game has already had', async () => {
    const [first, second] = await db.select().from(events);
    await db.update(events).set({ isActive: false });
    for (const { id } of [first, second]) await db.update(events).set({ isActive: true }).where(eq(events.id, id));

    const id = await startCare({ currentWeek: 4 });
    await endWeek(id, 4);
    await db.insert(monthlyRecords).values({ gameId: id, month: 2 });
    await db.update(games).set({ currentMonth: 2, currentStep: 'care', currentWeek: 4 }).where(eq(games.id, id));
    await endWeek(id, 4);
    expect((await eventsOf(id)).map(({ eventId }) => eventId).sort((a, b) => a - b)).toEqual([first.id, second.id]);
  });

  it('changes nothing when there is no event to pick', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await db.update(events).set({ isActive: false });
    const id = await startCare({ currentWeek: 4 });
    const before = await loadGameState(db, id);
    expect((await endWeek(id, 4)).status).toBe(500);
    expect(await loadGameState(db, id)).toEqual(before);
    expect(await statRows(id)).toEqual([]);
  });
});

describe('refusing', () => {
  it.each([1, 4])('a double click ends week %i only once', async (week) => {
    const id = await startCare({ currentWeek: week });
    const results = await Promise.all([endWeek(id, week), endWeek(id, week)]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect((await loadGameState(db, id)).stats.hunger).toBe(70);
    expect(await eventsOf(id)).toHaveLength(week === 4 ? 1 : 0);
  });

  it.each([
    [1, 409], [3, 409],
    [undefined, 400], [null, 400], ['2', 400], [0, 400], [5, 400], [2.5, 400], [[2], 400],
  ])('ending week %j during week 2', async (week, status) => {
    const id = await startCare({ currentWeek: 2 });
    const before = await loadGameState(db, id);
    expect((await endWeek(id, week)).status).toBe(status);
    expect(await loadGameState(db, id)).toEqual(before);
  });

  it.each(['budget', 'event', 'result', 'finished'])('the %s step', async (currentStep) => {
    const id = await startCare({ currentStep, currentWeek: null });
    const response = await endWeek(id, 1);
    expect([response.status, response.body]).toEqual([409, { error: 'You can only end a week while caring for your tiger.' }]);
  });

  it("another player's game, a missing game and a bad id, all with the same answer", async () => {
    const id = await startCare();
    for (const gameId of [id, 999999, 'abc']) {
      const response = await endWeek(gameId, 1, ben);
      expect([response.status, response.body]).toEqual([404, { error: "We couldn't find that game." }]);
    }
    expect((await loadGameState(db, id)).week).toBe(1);
  });

  it('a player who is not logged in, in the real app', async () => {
    const response = await request(createApp({ db })).post(`/api/games/${await startCare()}/care/end-week`).send({ week: 1 });
    expect(response.status).toBe(401);
  });
});
