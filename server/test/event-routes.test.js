import { eq } from 'drizzle-orm';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedEvents } from '../src/db/seed.js';
import { eventChoices, eventHistory, events, investments, monthlyRecords, savingsGoals, transactions } from '../src/db/schema.js';
import { loadGameState } from '../src/game/state.js';
import { AppError, errorHandler } from '../src/middleware/errors.js';
import { eventRoutes } from '../src/routes/events.js';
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
  // random 0 gives each fund its first outcome: the Steady Fund gains 0.5%.
  app.use('/api/games/:gameId', eventRoutes({ db, requireUser, random: () => 0 }));
  app.use(errorHandler);
});
afterAll(() => database.close());
beforeEach(async () => {
  ana = await addUser(db);
  ben = await addUser(db);
});

async function choicesOf(title) {
  const [event] = await db.select().from(events).where(eq(events.title, title));
  const rows = await db.select().from(eventChoices).where(eq(eventChoices.eventId, event.id)).orderBy(eventChoices.position);
  return { eventId: event.id, ids: rows.map((row) => row.id) };
}

// A game whose Care has ended, with the vet event saved, as care/end-week leaves it.
async function gameAtEvent(values = {}, title = 'Your tiger is sick') {
  const { game, month } = await addGame(db, { userId: ana.id, currentStep: 'event', ...values });
  // addGame always makes month 1's record, so move it to the game's month.
  if (values.currentMonth) await db.update(monthlyRecords).set({ month: values.currentMonth }).where(eq(monthlyRecords.id, month.id));
  const { eventId, ids } = await choicesOf(title);
  await db.insert(eventHistory).values({ gameId: game.id, monthlyRecordId: month.id, eventId });
  return { id: game.id, monthId: month.id, choices: ids };
}

const as = (user) => ({ 'test-user': String(user?.id ?? '') });
const getEvent = (id, user = ana) => request(app).get(`/api/games/${id}/event`).set(as(user));
const choose = (id, choiceId, user = ana) => request(app).post(`/api/games/${id}/event/choose`).set(as(user)).send({ choiceId });
const getResult = (id, user = ana) => request(app).get(`/api/games/${id}/result`).set(as(user));

describe('GET /event', () => {
  it('sends the event and its choices, with why a choice is not available', async () => {
    const { id, choices } = await gameAtEvent({ savingsSen: 5000 });
    const response = await getEvent(id);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      month: 1,
      petState: expect.any(String),
      event: { title: 'Your tiger is sick', category: 'pet_emergency', description: expect.any(String) },
    });
    expect(response.body.choices.map(({ id: choiceId, available, free }) => [choiceId, available, free])).toEqual([
      [choices[0], false, false],
      [choices[1], true, false],
      [choices[2], true, true],
    ]);
    expect(response.body.choices[0].unavailableReason).toBe('You need RM80 in Savings for this. You have RM50.');
    expect(response.body.choices[1].note).toBe('RM88 to repay over 3 months');
    expect(JSON.stringify(response.body)).not.toMatch(/effects|amount_sen/);
  });

  it('refuses before Care has ended', async () => {
    const { game } = await addGame(db, { userId: ana.id, currentStep: 'care', currentWeek: 2 });
    const response = await getEvent(game.id);
    expect(response.status).toBe(409);
    expect(response.body.error).toMatch(/after week 4/);
  });

  it("hides another player's game, and needs a login", async () => {
    const { id } = await gameAtEvent();
    expect((await getEvent(id, ben)).status).toBe(404);
    expect((await getEvent(id, null)).status).toBe(401);
  });
});

describe('POST /event/choose', () => {
  it('pays the vet from savings, saves the choice and moves to the result', async () => {
    const { id, monthId, choices } = await gameAtEvent({ savingsSen: 10000 });
    const response = await choose(id, choices[0]);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      month: 1,
      event: { title: 'Your tiger is sick' },
      choice: { label: 'Pay the vet from savings', resultText: expect.any(String), lesson: expect.any(String) },
      moneyChanges: [{ target: 'savings', change: -8000, reason: 'Paid the vet from savings' }],
      statChanges: [{ target: 'health', change: -10, reason: 'Treated early' }],
      money: { savings: 2000 },
      goalReached: false,
      yearlyReportDue: false,
    });

    const state = await loadGameState(db, id);
    expect(state.step).toBe('result');
    const [history] = await db.select().from(eventHistory).where(eq(eventHistory.monthlyRecordId, monthId));
    expect(history.choiceId).toBe(choices[0]);
    expect(history.chosenAt).toBeInstanceOf(Date);
  });

  it('takes the loan before the cost, and shows the amount owed', async () => {
    const { id, choices } = await gameAtEvent();
    const response = await choose(id, choices[1]);
    expect(response.status).toBe(200);
    expect(response.body.moneyChanges).toEqual([
      { target: 'needs', change: 8000, reason: 'Borrowed for the vet' },
      { target: 'debt', change: 8800, reason: 'Borrowed for the vet' },
      { target: 'needs', change: -8000, reason: 'Paid the vet with the loan' },
    ]);
    const state = await loadGameState(db, id);
    expect(state.loans).toEqual([expect.objectContaining({ amountOwedSen: 8800, monthTaken: 1, status: 'active' })]);
  });

  it('refuses a choice the player cannot afford, and changes nothing', async () => {
    const { id, choices } = await gameAtEvent({ savingsSen: 5000 });
    const response = await choose(id, choices[0]);
    expect(response.status).toBe(409);
    expect(response.body.error).toBe('You need RM80 in Savings for this. You have RM50.');
    const state = await loadGameState(db, id);
    expect(state.step).toBe('event');
    expect(state.money.savings).toBe(5000);
  });

  it("refuses another event's choice, and a missing one", async () => {
    const { id } = await gameAtEvent();
    const other = await choicesOf('Birthday money');
    expect((await choose(id, other.ids[0])).status).toBe(400);
    expect((await choose(id, undefined)).body.error).toBe('Please pick one of the choices.');
    expect((await choose(id, '1')).status).toBe(400);
  });

  it('counts a double click once', async () => {
    const { id, choices } = await gameAtEvent({ savingsSen: 10000 });
    const [first, second] = await Promise.all([choose(id, choices[0]), choose(id, choices[0])]);
    expect([first.status, second.status].sort()).toEqual([200, 409]);
    expect([first, second].find((r) => r.status === 409).body.error).toBe("You have already made this month's choice.");
    expect((await loadGameState(db, id)).money.savings).toBe(2000);
  });

  it('puts bonus money into unallocated, for next month', async () => {
    const { id, choices } = await gameAtEvent({}, 'Birthday money');
    const response = await choose(id, choices[0]);
    expect(response.body.money.unallocated).toBe(10000);
    expect(response.body.moneyChanges[0]).toMatchObject({ target: 'unallocated', change: 10000 });
  });

  it('updates each active investment once and saves the month', async () => {
    const { id, monthId, choices } = await gameAtEvent({ savingsSen: 3000 });
    await db.insert(investments).values({ gameId: id, optionKey: 'steady', amountInvestedSen: 10000, currentValueSen: 10000, monthStarted: 1 });
    const response = await choose(id, choices[2]);
    expect(response.body.moneyChanges).toEqual([{ target: 'investments', change: 50, reason: expect.stringContaining('Steady Fund') }]);

    const [record] = await db.select().from(monthlyRecords).where(eq(monthlyRecords.id, monthId));
    expect(record).toMatchObject({ savingsSen: 3000, investmentsValueSen: 10050, debtOwedSen: 0, closedAt: expect.any(Date) });
    expect(record.health).toBe((await loadGameState(db, id)).stats.health);
  });

  it('shows a savings goal reached this month, with its reward', async () => {
    const { id, choices } = await gameAtEvent({ savingsSen: 10000, happiness: 50 });
    await db.insert(savingsGoals).values({ gameId: id, targetSen: 1000, monthSet: 1 });
    const response = await choose(id, choices[2]);
    expect(response.body.goalReached).toBe(true);
    expect(response.body.statChanges).toContainEqual({ target: 'happiness', change: 20, reason: 'Savings goal reached!' });
  });

  it('offers the yearly report after the 12th month', async () => {
    const { id, choices } = await gameAtEvent({ currentMonth: 12 });
    const response = await choose(id, choices[2]);
    expect(response.body).toMatchObject({ month: 12, yearlyReportDue: true });
  });
});

describe('GET /result', () => {
  it('sends the same result again after a refresh', async () => {
    const { id, choices } = await gameAtEvent({ savingsSen: 10000 });
    const chosen = await choose(id, choices[0]);
    const again = await getResult(id);
    expect(again.status).toBe(200);
    expect(again.body).toEqual(chosen.body);
  });

  it('leaves out Care purchases and the budget', async () => {
    const { id, monthId, choices } = await gameAtEvent({ savingsSen: 10000 });
    await db.insert(transactions).values({ gameId: id, monthlyRecordId: monthId, week: 2, type: 'purchase', target: 'needs', changeSen: -7000, reason: 'Bought food', itemKey: 'food' });
    await choose(id, choices[0]);
    expect((await getResult(id)).body.moneyChanges.map((c) => c.reason)).toEqual(['Paid the vet from savings']);
  });

  it('refuses before the choice is made', async () => {
    const { id } = await gameAtEvent();
    const response = await getResult(id);
    expect(response.status).toBe(409);
    expect(response.body.error).toBe("The result is ready after this month's life event.");
  });

  it("hides another player's result", async () => {
    const { id, choices } = await gameAtEvent();
    await choose(id, choices[2]);
    expect((await getResult(id, ben)).status).toBe(404);
  });
});
