import { and, asc, desc, eq } from 'drizzle-orm';
import { monthlyRecords, transactions } from '../db/schema.js';

// Reads the money history. Only the update function writes it.

const BALANCES = ['unallocated', 'needs', 'wants', 'savings'];
const INCOME_AND_SPENDING = ['salary', 'purchase', 'event', 'loan_repayment'];

// One month's money changes, oldest first.
export const listTransactions = (db, gameId, month) =>
  db
    .select({
      id: transactions.id,
      week: transactions.week,
      type: transactions.type,
      target: transactions.target,
      change: transactions.changeSen,
      reason: transactions.reason,
    })
    .from(transactions)
    .innerJoin(monthlyRecords, eq(transactions.monthlyRecordId, monthlyRecords.id))
    .where(and(eq(transactions.gameId, gameId), eq(monthlyRecords.month, month)))
    .orderBy(asc(transactions.id));

// The months played so far, newest first.
export async function listMonths(db, gameId) {
  const rows = await db
    .select({ month: monthlyRecords.month })
    .from(monthlyRecords)
    .where(eq(monthlyRecords.gameId, gameId))
    .orderBy(desc(monthlyRecords.month));
  return rows.map(({ month }) => month);
}

const add = (rows) => rows.reduce((total, { change }) => total + change, 0);

// Money that came in, and money that was spent. Moving money between balances is neither.
export function summarise(rows) {
  const real = rows.filter(({ target, type }) => BALANCES.includes(target) && INCOME_AND_SPENDING.includes(type));
  return {
    income: add(real.filter(({ change }) => change > 0)),
    spending: Math.abs(add(real.filter(({ change }) => change < 0))),
  };
}

// Where the money to budget came from: this month's salary and repayments, then last month's bonus.
export function budgetSources(rows, unallocated) {
  const sources = rows.filter(({ target }) => target === 'unallocated').map(({ change, reason }) => ({ change, reason }));
  const bonus = unallocated - add(sources);
  return bonus > 0 ? [...sources, { change: bonus, reason: "Bonus from last month's event" }] : sources;
}
