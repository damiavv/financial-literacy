import { and, asc, eq } from 'drizzle-orm';
import { games, investments, loans, monthlyRecords, savingsGoals } from '../db/schema.js';
import { AppError } from '../middleware/errors.js';

const gameNotFound = () => new AppError(404, "We couldn't find that game.");

// For routes: loads a game only if it belongs to this user. A wrong id, a missing game and
// another player's game all give the same answer, so nobody can find out which games exist.
export async function loadOwnGameState(db, gameId, userId) {
  const id = Number(gameId);
  if (!Number.isSafeInteger(id) || id < 1) throw gameNotFound();
  const state = await loadGameState(db, id);
  if (state.userId !== userId) throw gameNotFound();
  return state;
}

// The game state that every module's rules read. It does not check who owns the game:
// routes use loadOwnGameState instead.
export async function loadGameState(db, gameId) {
  const [game] = await db.select().from(games).where(eq(games.id, gameId));
  if (!game) throw gameNotFound();

  const [record] = await db
    .select({ id: monthlyRecords.id })
    .from(monthlyRecords)
    .where(and(eq(monthlyRecords.gameId, gameId), eq(monthlyRecords.month, game.currentMonth)));

  return {
    ...readGameRow(game),
    monthlyRecordId: record?.id ?? null,
    loans: await db.select().from(loans).where(eq(loans.gameId, gameId)).orderBy(asc(loans.id)),
    investments: await db.select().from(investments).where(eq(investments.gameId, gameId)).orderBy(asc(investments.id)),
    goals: await db.select().from(savingsGoals).where(eq(savingsGoals.gameId, gameId)).orderBy(asc(savingsGoals.id)),
  };
}

export const readGameRow = (game) => ({
  id: game.id,
  userId: game.userId,
  month: game.currentMonth,
  step: game.currentStep,
  week: game.currentWeek,
  stats: { hunger: game.hunger, cleanliness: game.cleanliness, happiness: game.happiness, health: game.health },
  money: { unallocated: game.unallocatedSen, needs: game.needsSen, wants: game.wantsSen, savings: game.savingsSen },
});

const activeTotal = (records, field) =>
  records.filter((record) => record.status === 'active').reduce((total, record) => total + record[field], 0);

export const totalDebt = (state) => activeTotal(state.loans, 'amountOwedSen');
export const totalInvestments = (state) => activeTotal(state.investments, 'currentValueSen');
