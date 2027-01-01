// Ends one week of Care. Rules: docs/member3-pet-rules.md, and "Steps" in CLAUDE.md.
import { asc, eq } from 'drizzle-orm';
import { eventHistory, games } from '../db/schema.js';
import { loadEventsForPicking } from '../events/admin.js';
import { pickEvent } from '../events/pick.js';
import { toGameView } from '../game/games.js';
import { loadOwnGameState } from '../game/state.js';
import { applyEffects } from '../game/update.js';
import { AppError } from '../middleware/errors.js';
import { applyWeeklyDrop, checkHealth } from './rules.js';

const LAST_WEEK = 4;

// week:   the week the player is ending. It must be the current one, so a double click cannot end two.
// random: for picking the event; tests pass a fixed one
// Returns { game, statChanges: [{ target, change, reason }] }.
export async function endWeek(db, { gameId, userId, week, random }) {
  return db.transaction(async (tx) => {
    const state = await loadOwnGameState(tx, gameId, userId);
    if (!Number.isInteger(week) || week < 1 || week > LAST_WEEK) throw new AppError(400, 'Please say which week you are ending, from 1 to 4.');
    if (state.step !== 'care') throw new AppError(409, 'You can only end a week while caring for your tiger.');
    if (week !== state.week) throw new AppError(409, `It is week ${state.week} now. Nothing was changed.`);

    // The health check looks at the stats after the drop. Both are saved before the week moves,
    // so their history belongs to the week that ended.
    const drop = await applyEffects(tx, state.id, applyWeeklyDrop(state));
    const check = await applyEffects(tx, state.id, checkHealth(drop.state));

    const progress = week < LAST_WEEK ? { step: 'care', week: week + 1 } : { step: 'event', week: null };
    if (progress.step === 'event') await saveEvent(tx, state, random);
    await tx.update(games).set({ currentStep: progress.step, currentWeek: progress.week }).where(eq(games.id, state.id));

    return {
      game: toGameView({ ...check.state, ...progress }),
      statChanges: [...drop.statChanges, ...check.statChanges].map(({ stat, change, reason }) => ({ target: stat, change, reason })),
    };
  });
}

// Saving the event now means that refreshing the page cannot change it.
async function saveEvent(tx, state, random) {
  const history = await tx
    .select({ eventId: eventHistory.eventId })
    .from(eventHistory)
    .where(eq(eventHistory.gameId, state.id))
    .orderBy(asc(eventHistory.id));
  const eventId = pickEvent(await loadEventsForPicking(tx), history.map((row) => row.eventId), random);
  await tx.insert(eventHistory).values({ gameId: state.id, monthlyRecordId: state.monthlyRecordId, eventId });
}
