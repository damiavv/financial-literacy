// The figures saved at the end of each month, for the charts and reports.
// Rules: docs/member3-interface.md, section 8.
import { totalDebt, totalInvestments } from '../game/state.js';

// state:        the game after the life event and the investment updates
// transactions: this month's rows from the `transactions` table, including those updates
// Returns the snapshot columns of `monthly_records`. Net worth and goal percent are worked out from them.
export function getMonthlySnapshot(state, transactions) {
  const sum = (matches) => transactions.filter(matches).reduce((total, row) => total + row.changeSen, 0);
  const spentFrom = (target) => Math.abs(sum((row) => row.target === target && row.changeSen < 0));

  const investedSen = sum((row) => row.type === 'investment_buy' && row.target === 'investments');
  const budgetedToSavings = sum((row) => row.type === 'budget' && row.target === 'savings');
  // A goal reached this month comes first, even if the player has already set the next one.
  const goal = state.goals.find(({ monthReached }) => monthReached === state.month)
    ?? state.goals.find(({ monthReached }) => monthReached === null);

  return {
    salarySen: sum((row) => row.type === 'salary'),
    repaymentSen: Math.abs(sum((row) => row.type === 'loan_repayment' && row.target === 'unallocated')),
    spentNeedsSen: spentFrom('needs'),
    spentWantsSen: spentFrom('wants'),
    // Money for investments passes through Savings, so leave it out. Otherwise it is counted twice.
    addedSavingsSen: budgetedToSavings - investedSen,
    investedSen,
    unallocatedSen: state.money.unallocated,
    savingsSen: state.money.savings,
    investmentsValueSen: totalInvestments(state),
    debtOwedSen: totalDebt(state),
    goalTargetSen: goal?.targetSen ?? null,
    goalReached: goal !== undefined && goal.monthReached !== null,
    ...state.stats,
  };
}
