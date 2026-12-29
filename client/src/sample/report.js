// Builds a yearly or final report from the monthly snapshots. Like evaluation.js,
// this is a plain function meant to move to the server.
import { evaluatePlayer } from './evaluation.js';

const sum = (records, key) => records.reduce((total, r) => total + r[key], 0);
const mean = (records, key) => Math.round(sum(records, key) / records.length);
// Reports count money that is not budgeted yet (CLAUDE.md, "Game length").
const worth = (r) => r.netWorth + r.unallocated;

export function buildReport(type, { records: all, monthlySalary, goal }) {
  const last = all.at(-1);
  if (!last) throw new Error('A report needs at least one month');
  if (type === 'yearly' && last.month % 12 !== 0) throw new Error('A yearly report needs a full year');

  const records = type === 'yearly' ? all.slice(-12) : all;
  const before = all[all.length - records.length - 1];
  const netWorthStart = before ? worth(before) : 0;
  const netWorthEnd = worth(last);

  return {
    type,
    year: type === 'yearly' ? last.month / 12 : null,
    fromMonth: records[0].month,
    toMonth: last.month,
    totals: {
      salary: sum(records, 'salary'),
      needs: sum(records, 'spentNeeds'),
      wants: sum(records, 'spentWants'),
      savings: sum(records, 'addedToSavings'),
      invested: sum(records, 'invested'),
      repayments: sum(records, 'repaymentPaid'),
    },
    closing: {
      savings: last.savingsBalance,
      investments: last.investmentsValue,
      debt: last.debtOwed,
      unallocated: last.unallocated,
      netWorth: netWorthEnd,
    },
    netWorthStart,
    netWorthChange: netWorthEnd - netWorthStart,
    averages: { health: mean(records, 'health'), happiness: mean(records, 'happiness') },
    goal,
    records,
    evaluation: evaluatePlayer({
      monthlySalary,
      records,
      savings: last.savingsBalance,
      debt: last.debtOwed,
      netWorthStart,
      netWorthEnd,
    }),
  };
}
