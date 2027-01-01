import { MONTHLY_SALARY_SEN } from '../config/economy.js';
import { AppError } from '../middleware/errors.js';

// The effects that start the next month: salary in first, then loan repayments out.
// The next-month route passes them to applyEffects with { type: 'salary' }, and moves the month
// and step in the same transaction.
//
// `state` is the game on its result screen. Any other step is refused, so refreshing or clicking
// twice cannot pay the salary again. `repayLoans(state)` is Member 3's rule: it returns the
// "repay_loan" actions. Last month's bonus is already in unallocated, so it needs no effect.
export function startMonthEffects(state, { repayLoans }) {
  if (state.step !== 'result') throw new AppError(409, 'This month is not over yet.');

  const salary = { target: 'unallocated', change: MONTHLY_SALARY_SEN, reason: 'Your salary for this month' };
  const paid = { ...state, money: { ...state.money, unallocated: state.money.unallocated + MONTHLY_SALARY_SEN } };
  return [salary, ...repayLoans(paid)];
}
