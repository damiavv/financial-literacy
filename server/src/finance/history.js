import { and, asc, eq, isNotNull } from 'drizzle-orm';
import { monthlyRecords } from '../db/schema.js';

// The monthly snapshots for the charts and reports, oldest first. All amounts are in sen.
// A month is included once it is closed, because its snapshot is empty until then.
export async function listHistory(db, gameId) {
  const rows = await db
    .select()
    .from(monthlyRecords)
    .where(and(eq(monthlyRecords.gameId, gameId), isNotNull(monthlyRecords.closedAt)))
    .orderBy(asc(monthlyRecords.month));
  return rows.map(describeMonth);
}

const describeMonth = (row) => ({
  month: row.month,
  salary: row.salarySen,
  repaymentPaid: row.repaymentSen,
  spentNeeds: row.spentNeedsSen,
  spentWants: row.spentWantsSen,
  addedToSavings: row.addedSavingsSen,
  invested: row.investedSen,
  savingsBalance: row.savingsSen,
  unallocated: row.unallocatedSen,
  investmentsValue: row.investmentsValueSen,
  debtOwed: row.debtOwedSen,
  netWorth: row.savingsSen + row.investmentsValueSen - row.debtOwedSen,
  goalPercent: row.goalTargetSen === null ? null : Math.min(100, Math.floor((row.savingsSen / row.goalTargetSen) * 100)),
  goalReached: row.goalReached,
  hunger: row.hunger,
  cleanliness: row.cleanliness,
  happiness: row.happiness,
  health: row.health,
});
