// Create, read, update and delete life events, for the admin screen and the seed script.
// Rules: docs/member4-events.md, sections 5 and 6. These functions do not check who is asking:
// the admin routes must check the admin role first.
import { and, asc, eq, ne } from 'drizzle-orm';
import { eventChoices, eventHistory, events } from '../db/schema.js';
import { AppError } from '../middleware/errors.js';
import { validateEvent } from './validate.js';

// Refused because the event breaks the rules. `problems` lists each one with its field,
// so the admin screen can show them all at once.
export class EventValidationError extends AppError {
  constructor(problems) {
    super(400, `This event cannot be saved: ${problems.map((problem) => problem.message).join(' ')}`);
    this.name = 'EventValidationError';
    this.problems = problems;
  }
}

const notFound = () => new AppError(404, "We couldn't find that event.");
const LAST_ACTIVE = 'At least one event must stay switched on, or the game would have no event to pick.';

// Only these fields are saved, whatever else the request contains.
function eventValues(input) {
  return { title: input.title, description: input.description, category: input.category };
}

function choiceValues(choice) {
  return {
    position: choice.position,
    label: choice.label,
    effects: choice.effects,
    resultText: choice.resultText,
    lesson: choice.lesson,
  };
}

function checkEvent(input) {
  const problems = validateEvent(input);
  if (problems.length > 0) throw new EventValidationError(problems);
  if (input.isActive !== undefined && typeof input.isActive !== 'boolean') {
    throw new EventValidationError([{ field: 'isActive', message: 'isActive must be true or false.' }]);
  }
}

async function insertEvent(tx, input) {
  const [event] = await tx
    .insert(events)
    .values({ ...eventValues(input), isActive: input.isActive ?? true })
    .returning({ id: events.id });
  await tx.insert(eventChoices).values(input.choices.map((choice) => ({ ...choiceValues(choice), eventId: event.id })));
  return event.id;
}

async function usedEventIds(db) {
  const rows = await db.selectDistinct({ eventId: eventHistory.eventId }).from(eventHistory);
  return new Set(rows.map((row) => row.eventId));
}

async function isUsed(db, eventId) {
  const [row] = await db.select({ id: eventHistory.id }).from(eventHistory).where(eq(eventHistory.eventId, eventId)).limit(1);
  return row !== undefined;
}

async function otherActiveCount(db, eventId) {
  const rows = await db
    .select({ id: events.id })
    .from(events)
    .where(and(eq(events.isActive, true), ne(events.id, eventId)));
  return rows.length;
}

// Every event, newest last, with whether it has appeared in a game. Choices are left out.
export async function listEvents(db) {
  const rows = await db.select().from(events).orderBy(asc(events.id));
  const used = await usedEventIds(db);
  return rows.map((event) => ({ ...event, used: used.has(event.id) }));
}

// One event with its three choices, in position order.
export async function getEvent(db, eventId) {
  const [event] = await db.select().from(events).where(eq(events.id, eventId));
  if (!event) throw notFound();
  const choices = await db
    .select()
    .from(eventChoices)
    .where(eq(eventChoices.eventId, eventId))
    .orderBy(asc(eventChoices.position));
  return { ...event, used: await isUsed(db, eventId), choices };
}

// Adds an event and its three choices together. Returns the saved event.
export async function createEvent(db, input) {
  checkEvent(input);
  const eventId = await db.transaction((tx) => insertEvent(tx, input));
  return getEvent(db, eventId);
}

// Changes an event and its choices, or switches it on or off.
// The three choice rows are updated in place, matched by position, because past games'
// event_history points to them. They are never deleted and added again.
export async function updateEvent(db, eventId, input) {
  checkEvent(input);
  await db.transaction(async (tx) => {
    const [event] = await tx.select().from(events).where(eq(events.id, eventId));
    if (!event) throw notFound();
    const isActive = input.isActive ?? event.isActive;
    if (event.isActive && !isActive && (await otherActiveCount(tx, eventId)) === 0) {
      throw new AppError(409, LAST_ACTIVE);
    }

    await tx
      .update(events)
      .set({ ...eventValues(input), isActive })
      .where(eq(events.id, eventId));
    for (const choice of input.choices) {
      const { position, ...values } = choiceValues(choice);
      await tx
        .update(eventChoices)
        .set(values)
        .where(and(eq(eventChoices.eventId, eventId), eq(eventChoices.position, position)));
    }
  });
  return getEvent(db, eventId);
}

// Deletes an event that has never appeared in a game. An event that has appeared is
// switched off instead, so past games keep their history.
// Returns { deleted: true } or { deleted: false, switchedOff: true }.
export async function deleteEvent(db, eventId) {
  return db.transaction(async (tx) => {
    const [event] = await tx.select().from(events).where(eq(events.id, eventId));
    if (!event) throw notFound();
    if (event.isActive && (await otherActiveCount(tx, eventId)) === 0) {
      throw new AppError(409, LAST_ACTIVE);
    }

    if (await isUsed(tx, eventId)) {
      await tx.update(events).set({ isActive: false }).where(eq(events.id, eventId));
      return { deleted: false, switchedOff: true };
    }
    // The choices are deleted with the event (on delete cascade).
    await tx.delete(events).where(eq(events.id, eventId));
    return { deleted: true };
  });
}

// For the seed script: adds every event in the list, all or none. Each is checked first.
export async function addEvents(db, list) {
  list.forEach(checkEvent);
  await db.transaction(async (tx) => {
    for (const input of list) await insertEvent(tx, input);
  });
}

// For pickEvent: every event's id and whether it is switched on.
export async function loadEventsForPicking(db) {
  return db.select({ id: events.id, isActive: events.isActive }).from(events);
}
