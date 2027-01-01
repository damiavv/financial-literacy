// The money figures for the pet home screen and the dashboard. All amounts are in sen.
import { totalDebt, totalInvestments } from '../game/state.js';
import { getGoalProgress } from './goals.js';
import { getRepaymentDue } from './loans.js';

export function getFinanceOverview(state) {
  const { savings, unallocated } = state.money;
  const investments = totalInvestments(state);
  const debt = totalDebt(state);
  return {
    savings,
    unallocated,
    totalInvestments: investments,
    totalDebt: debt,
    nextRepayment: getRepaymentDue(state).totalSen,
    // Money not budgeted yet counts too (CLAUDE.md, "Game length").
    netWorth: savings + unallocated + investments - debt,
    goal: getGoalProgress(state),
  };
}
