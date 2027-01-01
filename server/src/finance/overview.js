// Everything the finance screen, the pet home screen and the dashboard show about money.
// All amounts are in sen.
import { FUNDS, INVESTMENT_LOCK_MONTHS } from '../config/finance.js';
import { totalDebt, totalInvestments } from '../game/state.js';
import { getGoalProgress, getGoalRange } from './goals.js';
import { sellableFromMonth } from './investments.js';
import { getRepaymentDue } from './loans.js';

export function getFinanceOverview(state) {
  const { savings, unallocated } = state.money;
  const investments = totalInvestments(state);
  const debt = totalDebt(state);
  const repayments = getRepaymentDue(state);
  const range = getGoalRange(state);

  return {
    month: state.month,
    step: state.step,
    savings,
    unallocated,
    totalInvestments: investments,
    totalDebt: debt,
    nextRepayment: repayments.totalSen,
    // Money not budgeted yet counts too (CLAUDE.md, "Game length").
    netWorth: savings + unallocated + investments - debt,
    goal: getGoalProgress(state),
    goalRange: { min: range.minSen, max: range.maxSen },
    loans: repayments.loans.map(({ loanId, amountSen, reason }) => {
      const loan = state.loans.find(({ id }) => id === loanId);
      return { id: loanId, reason, borrowed: loan.amountBorrowedSen, owed: loan.amountOwedSen, nextRepayment: amountSen };
    }),
    investments: state.investments.map((holding) => describeHolding(state, holding)),
    lockMonths: INVESTMENT_LOCK_MONTHS,
    funds: Object.entries(FUNDS).map(([key, { name, risk, outcomes }]) => ({ key, name, risk, outcomes })),
  };
}

function describeHolding(state, holding) {
  const sold = holding.status === 'sold';
  const sellableFrom = sellableFromMonth(holding);
  return {
    id: holding.id,
    name: FUNDS[holding.optionKey].name,
    invested: holding.amountInvestedSen,
    value: sold ? holding.saleValueSen : holding.currentValueSen,
    monthStarted: holding.monthStarted,
    monthSold: holding.monthSold,
    sold,
    sellableFrom,
    locked: !sold && state.month < sellableFrom,
  };
}
