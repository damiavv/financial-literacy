import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EVENTS } from '../src/data/events.js';
import * as s from '../src/db/schema.js';
import {
  addEvents,
  createEvent,
  deleteEvent,
  EventValidationError,
  getEvent,
  listEvents,
  loadEventsForPicking,
  updateEvent,
} from '../src/events/admin.js';
import { pickEvent } from '../src/events/pick.js';
import { addGame, createTestDatabase } from './helpers.js';

// Each test gets its own database, because several tests depend on how many events exist.
let database;
let db;
beforeEach(async () => {
  database = await createTestDatabase();
  db = database.db;
});
afterEach(() => database.close());

const vetEvent = () => structuredClone(EVENTS[0]);

// Makes an event "used": a game has had it, and chose its first option.
async function useEvent(eventId) {
  const { game, month } = await addGame(db);
  const [choice] = await db.select().from(s.eventChoices).where(eq(s.eventChoices.eventId, eventId)).limit(1);
  const [row] = await db
    .insert(s.eventHistory)
    .values({ gameId: game.id, monthlyRecordId: month.id, eventId, choiceId: choice.id, chosenAt: new Date() })
    .returning();
  return row;
}

describe('addEvents (seed)', () => {
  it('adds all 20 events with three choices each', async () => {
    await addEvents(db, EVENTS);
    const list = await listEvents(db);
    expect(list).toHaveLength(20);
    expect(list.every((event) => event.isActive && !event.used)).toBe(true);
    expect(await db.select().from(s.eventChoices)).toHaveLength(60);
  });

  it('adds nothing if any event is invalid', async () => {
    const broken = vetEvent();
    broken.choices.pop();
    await expect(addEvents(db, [vetEvent(), broken])).rejects.toBeInstanceOf(EventValidationError);
    expect(await listEvents(db)).toEqual([]);
  });
});

describe('getEvent', () => {
  it('returns the event with its choices in position order, effects included', async () => {
    const created = await createEvent(db, vetEvent());
    const event = await getEvent(db, created.id);
    expect(event.title).toBe('Your tiger is sick');
    expect(event.choices.map((choice) => choice.position)).toEqual([1, 2, 3]);
    expect(event.choices[1].effects).toEqual(EVENTS[0].choices[1].effects);
    expect(event.choices[0].resultText).toBe(EVENTS[0].choices[0].resultText);
  });

  it('refuses an event that does not exist', async () => {
    await expect(getEvent(db, 999)).rejects.toMatchObject({ status: 404 });
  });
});

describe('createEvent', () => {
  it('refuses an event with no free choice, listing the problem, and saves nothing', async () => {
    const event = vetEvent();
    event.choices[2].effects = [{ target: 'wants', change: -1000, reason: 'A small cost' }];
    const error = await createEvent(db, event).catch((e) => e);
    expect(error).toBeInstanceOf(EventValidationError);
    expect(error.status).toBe(400);
    expect(error.problems).toContainEqual({
      field: 'choices',
      message: 'At least one choice must be free: no money taken and no loan.',
    });
    expect(await listEvents(db)).toEqual([]);
  });

  it('ignores fields the admin should not set', async () => {
    const event = { ...vetEvent(), id: 999, used: true, createdAt: 'yesterday' };
    const saved = await createEvent(db, event);
    expect(saved.id).not.toBe(999);
    expect(saved.used).toBe(false);
  });

  it('saves text that looks like HTML exactly as typed', async () => {
    const saved = await createEvent(db, { ...vetEvent(), title: '<script>alert(1)</script>' });
    expect(saved.title).toBe('<script>alert(1)</script>');
  });

  it('refuses an isActive that is not true or false', async () => {
    await expect(createEvent(db, { ...vetEvent(), isActive: 'yes' })).rejects.toBeInstanceOf(EventValidationError);
  });
});

describe('updateEvent', () => {
  it('changes the text in place, keeping the same choice rows and past history', async () => {
    const created = await createEvent(db, vetEvent());
    const history = await useEvent(created.id);
    const oldChoiceIds = created.choices.map((choice) => choice.id);

    const changed = vetEvent();
    changed.title = 'Your tiger has a cold';
    changed.choices[0].label = 'Pay the vet';
    const updated = await updateEvent(db, created.id, changed);

    expect(updated.title).toBe('Your tiger has a cold');
    expect(updated.choices[0].label).toBe('Pay the vet');
    expect(updated.choices.map((choice) => choice.id)).toEqual(oldChoiceIds);
    const [row] = await db.select().from(s.eventHistory).where(eq(s.eventHistory.id, history.id));
    expect(row.choiceId).toBe(history.choiceId);
  });

  it('refuses an invalid change and keeps the event as it was', async () => {
    const created = await createEvent(db, vetEvent());
    const broken = vetEvent();
    broken.title = '';
    await expect(updateEvent(db, created.id, broken)).rejects.toBeInstanceOf(EventValidationError);
    expect((await getEvent(db, created.id)).title).toBe('Your tiger is sick');
  });

  it('switches an event off and on', async () => {
    await addEvents(db, EVENTS.slice(0, 2));
    const [first] = await listEvents(db);
    expect((await updateEvent(db, first.id, { ...EVENTS[0], isActive: false })).isActive).toBe(false);
    expect((await updateEvent(db, first.id, { ...EVENTS[0], isActive: true })).isActive).toBe(true);
  });

  it('keeps the current on/off setting when isActive is left out', async () => {
    await addEvents(db, EVENTS.slice(0, 2));
    const [first] = await listEvents(db);
    await updateEvent(db, first.id, { ...EVENTS[0], isActive: false });
    expect((await updateEvent(db, first.id, EVENTS[0])).isActive).toBe(false);
  });

  it('refuses to switch off the last active event', async () => {
    const created = await createEvent(db, vetEvent());
    await expect(updateEvent(db, created.id, { ...vetEvent(), isActive: false })).rejects.toMatchObject({ status: 409 });
    expect((await getEvent(db, created.id)).isActive).toBe(true);
  });

  it('refuses an event that does not exist', async () => {
    await expect(updateEvent(db, 999, vetEvent())).rejects.toMatchObject({ status: 404 });
  });
});

describe('deleteEvent', () => {
  it('deletes an event that has never been used, with its choices', async () => {
    await addEvents(db, EVENTS.slice(0, 2));
    const [first] = await listEvents(db);
    expect(await deleteEvent(db, first.id)).toEqual({ deleted: true });
    await expect(getEvent(db, first.id)).rejects.toMatchObject({ status: 404 });
    expect(await db.select().from(s.eventChoices).where(eq(s.eventChoices.eventId, first.id))).toEqual([]);
  });

  it('switches off a used event instead, keeping its history', async () => {
    await addEvents(db, EVENTS.slice(0, 2));
    const [first] = await listEvents(db);
    const history = await useEvent(first.id);
    expect(await deleteEvent(db, first.id)).toEqual({ deleted: false, switchedOff: true });
    const event = await getEvent(db, first.id);
    expect(event).toMatchObject({ isActive: false, used: true });
    const [row] = await db.select().from(s.eventHistory).where(eq(s.eventHistory.id, history.id));
    expect(row.eventId).toBe(first.id);
  });

  it('refuses to delete the last active event', async () => {
    const created = await createEvent(db, vetEvent());
    await expect(deleteEvent(db, created.id)).rejects.toMatchObject({ status: 409 });
  });

  it('allows deleting an event that is already switched off', async () => {
    await addEvents(db, EVENTS.slice(0, 2));
    const [first] = await listEvents(db);
    await updateEvent(db, first.id, { ...EVENTS[0], isActive: false });
    expect(await deleteEvent(db, first.id)).toEqual({ deleted: true });
  });

  it('refuses an event that does not exist', async () => {
    await expect(deleteEvent(db, 999)).rejects.toMatchObject({ status: 404 });
  });
});

describe('listEvents', () => {
  it('marks which events have been used', async () => {
    await addEvents(db, EVENTS.slice(0, 3));
    const [, second] = await listEvents(db);
    await useEvent(second.id);
    expect((await listEvents(db)).map((event) => event.used)).toEqual([false, true, false]);
  });
});

describe('loadEventsForPicking', () => {
  it('gives pickEvent only the events that are switched on', async () => {
    await addEvents(db, EVENTS.slice(0, 3));
    const [first, second, third] = await listEvents(db);
    await updateEvent(db, second.id, { ...EVENTS[1], isActive: false });
    const forPicking = await loadEventsForPicking(db);
    expect(forPicking).toHaveLength(3);
    expect(pickEvent(forPicking, [first.id], () => 0)).toBe(third.id);
  });
});
