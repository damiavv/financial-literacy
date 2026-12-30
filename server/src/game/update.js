import { eq } from 'drizzle-orm';
import { games, investments, loans, savingsGoals, statChanges, transactions } from '../db/schema.js';
import { planEffects } from './effects.js';
import { loadGameState } from './state.js';

// The only code that changes a game's money, pet stats, loans and investments.
// Call it inside db.transaction, together with the step change that belongs to it.
// How to use it: docs/update-function.md
export async function applyEffects(tx, gameId, effects, options) {
  // Only a transaction can be rolled back. Without one, a failure could leave half the changes.
  if (typeof tx.rollback !== 'function') throw new TypeError('applyEffects must run inside db.transaction');

  const before = await loadGameState(tx, gameId);
  if (before.monthlyRecordId === null) throw new Error(`Game ${gameId} has no record for month ${before.month}`);

  // Everything is checked here, before the first write.
  const plan = planEffects(before, effects, options);
  const { state } = plan;

  await tx
    .update(games)
    .set({
      ...state.stats,
      unallocatedSen: state.money.unallocated,
      needsSen: state.money.needs,
      wantsSen: state.money.wants,
      savingsSen: state.money.savings,
    })
    .where(eq(games.id, gameId));

  await saveRecords(tx, loans, before.loans, state.loans);
  await saveRecords(tx, investments, before.investments, state.investments);
  await saveRecords(tx, savingsGoals, before.goals, state.goals);

  const shared = { gameId, monthlyRecordId: before.monthlyRecordId, week: before.week };
  const moneyRows = plan.moneyChanges.map(({ loan, investment, ...change }) => ({
    ...shared,
    ...change,
    loanId: loan?.id,
    investmentId: investment?.id,
  }));
  const statRows = plan.statChanges.map((change) => ({ ...shared, ...change }));
  if (moneyRows.length > 0) await tx.insert(transactions).values(moneyRows);
  if (statRows.length > 0) await tx.insert(statChanges).values(statRows);

  return {
    state,
    moneyChanges: plan.moneyChanges.map(({ target, changeSen, reason }) => ({ target, changeSen, reason })),
    statChanges: plan.statChanges,
    goalReached: plan.goalReached,
  };
}

// Adds new records, giving them their id, and saves the ones that changed.
async function saveRecords(tx, table, before, after) {
  for (const record of after) {
    if (record.id === undefined) {
      const [saved] = await tx.insert(table).values(record).returning({ id: table.id });
      record.id = saved.id;
      continue;
    }
    const old = before.find((item) => item.id === record.id);
    if (Object.keys(record).some((key) => record[key] !== old[key])) {
      const { id, ...values } = record;
      await tx.update(table).set(values).where(eq(table.id, id));
    }
  }
}
