import { and, desc, eq } from 'drizzle-orm';
import { MONTHLY_SALARY_SEN } from '../config/economy.js';
import { STARTING_STATS } from '../config/pet.js';
import { MONTHS_PER_REPORT } from '../config/reports.js';
import { games, monthlyRecords } from '../db/schema.js';
import { repayLoans } from '../finance/loans.js';
import { AppError } from '../middleware/errors.js';
import { startMonthEffects } from '../money/start-month.js';
import { getPetState } from '../pet/rules.js';
import { loadOwnGameState, readGameRow } from './state.js';
import { applyEffects } from './update.js';

// What the player's browser receives for a game.
export function toGameView({ id, month, step, week, stats, money }) {
  const yearlyReportDue = step === 'result' && month % MONTHS_PER_REPORT === 0;
  return { id, month, step, week, yearlyReportDue, stats, ...getPetState({ stats }), money };
}

export async function createGame(db, userId) {
  return db.transaction(async (tx) => {
    const [game] = await tx
      .insert(games)
      .values({ userId, currentStep: 'budget', ...STARTING_STATS })
      .returning({ id: games.id });
    await tx.insert(monthlyRecords).values({ gameId: game.id, month: 1 });
    // A new game has no loans, so the first month starts with the salary alone.
    const salary = { target: 'unallocated', change: MONTHLY_SALARY_SEN, reason: 'Your salary for this month' };
    const { state } = await applyEffects(tx, game.id, [salary], { type: 'salary' });
    return toGameView(state);
  });
}

// Most recently played first.
export async function listGames(db, userId) {
  const rows = await db.select().from(games).where(eq(games.userId, userId)).orderBy(desc(games.updatedAt), desc(games.id));
  return rows.map((row) => toGameView(readGameRow(row)));
}

export async function getGame(db, gameId, userId) {
  return toGameView(await loadOwnGameState(db, gameId, userId));
}

// The player leaves the result screen, or chooses "Keep playing" after a yearly report.
// Pays the salary, then takes loan repayments. A second click finds the game in `budget` and is refused.
export async function startNextMonth(db, gameId, userId) {
  return db.transaction(async (tx) => {
    const before = await loadOwnGameState(tx, gameId, userId);
    if (before.step === 'finished') throw new AppError(409, 'This game has finished.');
    const effects = startMonthEffects(before, { repayLoans });

    // The new month comes first, so the salary and repayments are recorded in it.
    const month = before.month + 1;
    await tx.insert(monthlyRecords).values({ gameId: before.id, month });
    await tx.update(games).set({ currentMonth: month, currentStep: 'budget' }).where(eq(games.id, before.id));
    const { state } = await applyEffects(tx, before.id, effects, { type: 'salary' });
    return toGameView(state);
  });
}

// "Finish game", offered with the yearly report after every 12th month. It cannot be undone.
export async function finishGame(db, gameId, userId) {
  return db.transaction(async (tx) => {
    const game = toGameView(await loadOwnGameState(tx, gameId, userId));
    if (game.step === 'finished') throw new AppError(409, 'This game has finished.');
    if (!game.yearlyReportDue) throw new AppError(409, 'You can finish the game after a yearly report.');
    await tx.update(games).set({ currentStep: 'finished' }).where(eq(games.id, game.id));
    return toGameView({ ...game, step: 'finished' });
  });
}

// The database deletes the game's history, loans, investments and goals with it.
export async function deleteGame(db, gameId, userId) {
  const { id } = await loadOwnGameState(db, gameId, userId);
  await db.delete(games).where(and(eq(games.id, id), eq(games.userId, userId)));
}
