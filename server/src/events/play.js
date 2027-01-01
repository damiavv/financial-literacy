// The player's life event and end-of-month result. Routes: docs/member4-events.md, sections 5 and 7.
// Member 3's care/end-week has already picked this month's event and saved it in event_history.
import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { eventHistory, monthlyRecords, statChanges, transactions, games } from '../db/schema.js';
import { getMonthlySnapshot } from '../finance/snapshot.js';
import { updateInvestments } from '../finance/investments.js';
import { toGameView } from '../game/games.js';
import { loadGameState, loadOwnGameState } from '../game/state.js';
import { applyEffects } from '../game/update.js';
import { AppError } from '../middleware/errors.js';
import { getEvent } from './admin.js';
import { getChoiceOptions, resolveChoice } from './choices.js';

// The money moved by the event and by the month's investment updates. A loan shows twice:
// the money into Needs and the amount now owed.
const RESULT_MONEY_TYPES = ['event', 'loan_taken', 'investment_update'];

const describeEvent = ({ title, description, category }) => ({ title, description, category });

function requireStep(state, step) {
  if (state.step === step) return;
  if (step === 'event' && state.step === 'result') throw new AppError(409, "You have already made this month's choice.");
  if (step === 'event') throw new AppError(409, 'There is no life event right now. It comes after week 4 of Care.');
  throw new AppError(409, "The result is ready after this month's life event.");
}

async function loadMonthEvent(db, state) {
  const [row] = await db
    .select()
    .from(eventHistory)
    .where(and(eq(eventHistory.gameId, state.id), eq(eventHistory.monthlyRecordId, state.monthlyRecordId)));
  // care/end-week saves the event in the same transaction that moves the game to `event`.
  if (!row) throw new Error(`Game ${state.id} has no event for month ${state.month}`);
  return { row, event: await getEvent(db, row.eventId) };
}

// GET .../event: the event and its choices, each with whether the player can take it now.
export async function getMonthEvent(db, gameId, userId) {
  const state = await loadOwnGameState(db, gameId, userId);
  requireStep(state, 'event');
  const { event } = await loadMonthEvent(db, state);
  const { petState, problems } = toGameView(state);
  return { month: state.month, petState, problems, event: describeEvent(event), choices: getChoiceOptions(state, event) };
}

// POST .../event/choose, in one transaction: the choice's effects, the month's investment updates,
// the monthly snapshot, and the move to `result`. A second click finds the game in `result` and changes nothing.
// random: for the investment updates; tests pass a fixed one.
export async function chooseEvent(db, { gameId, userId, choiceId, random }) {
  return db.transaction(async (tx) => {
    const state = await loadOwnGameState(tx, gameId, userId);
    if (!Number.isSafeInteger(choiceId) || choiceId < 1) throw new AppError(400, 'Please pick one of the choices.');
    requireStep(state, 'event');
    const { row, event } = await loadMonthEvent(tx, state);

    const { effects } = resolveChoice(state, event, choiceId);
    const afterChoice = await applyEffects(tx, state.id, effects, { type: 'event' });
    const afterInvesting = await applyEffects(tx, state.id, updateInvestments(afterChoice.state, random));

    await tx
      .update(eventHistory)
      .set({ choiceId, chosenAt: new Date() })
      .where(and(eq(eventHistory.id, row.id), isNull(eventHistory.choiceId)));

    const monthRows = await tx.select().from(transactions).where(eq(transactions.monthlyRecordId, state.monthlyRecordId));
    await tx
      .update(monthlyRecords)
      .set({ ...getMonthlySnapshot(afterInvesting.state, monthRows), closedAt: new Date() })
      .where(eq(monthlyRecords.id, state.monthlyRecordId));

    await tx.update(games).set({ currentStep: 'result', currentWeek: null }).where(eq(games.id, state.id));
    return readResult(tx, await loadGameState(tx, state.id));
  });
}

// GET .../result: the same answer as choosing, so refreshing the result screen shows it again.
export async function getMonthResult(db, gameId, userId) {
  const state = await loadOwnGameState(db, gameId, userId);
  requireStep(state, 'result');
  return readResult(db, state);
}

async function readResult(db, state) {
  const { row, event } = await loadMonthEvent(db, state);
  const choice = event.choices.find(({ id }) => id === row.choiceId);
  const thisMonth = (table) => eq(table.monthlyRecordId, state.monthlyRecordId);

  const money = await db
    .select()
    .from(transactions)
    .where(and(thisMonth(transactions), inArray(transactions.type, RESULT_MONEY_TYPES)))
    .orderBy(asc(transactions.id));
  // Care's weekly changes have a week. The event's, and a goal reward, do not.
  const stats = await db
    .select()
    .from(statChanges)
    .where(and(thisMonth(statChanges), isNull(statChanges.week)))
    .orderBy(asc(statChanges.id));

  const game = toGameView(state);
  return {
    month: game.month,
    event: describeEvent(event),
    choice: { label: choice.label, resultText: choice.resultText, lesson: choice.lesson },
    moneyChanges: money.map(({ target, changeSen, reason }) => ({ target, change: changeSen, reason })),
    statChanges: stats.map(({ stat, change, reason }) => ({ target: stat, change, reason })),
    stats: game.stats,
    money: game.money,
    petState: game.petState,
    problems: game.problems,
    goalReached: state.goals.some(({ monthReached }) => monthReached === state.month),
    yearlyReportDue: game.yearlyReportDue,
  };
}
