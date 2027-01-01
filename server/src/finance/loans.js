// Loans and repayments. Rules: docs/member3-interface.md, section 4.
// No database or HTTP here. Each function reads the game state and never changes it.
import { MONTHLY_SALARY_SEN } from '../config/economy.js';
import { LOAN } from '../config/finance.js';
import { AppError } from '../middleware/errors.js';
import { formatMoney } from '../lib/money.js';

const MAX_REPAYMENT_SEN = Math.floor((MONTHLY_SALARY_SEN * LOAN.maxRepaymentPercentOfSalary) / 100);

const activeLoans = (state) => state.loans.filter((loan) => loan.status === 'active');

// The equal parts are rounded down, and the last part also takes the few sen left over.
function loanTerms(amountBorrowedSen) {
  const amountOwedSen = amountBorrowedSen + Math.round((amountBorrowedSen * LOAN.feePercent) / 100);
  return { amountBorrowedSen, amountOwedSen, monthlyRepaymentSen: Math.floor(amountOwedSen / LOAN.repaymentMonths) };
}

const isLastRepayment = ({ amountOwedSen, monthlyRepaymentSen }) => amountOwedSen < 2 * monthlyRepaymentSen;

// The last part is the largest, so the limit counts that one.
const largestRepayment = ({ amountOwedSen, monthlyRepaymentSen }) => monthlyRepaymentSen + (amountOwedSen % monthlyRepaymentSen);

// Returns { allowed, reason }. The reason is for the player, and is null when the loan is allowed.
export function canTakeLoan(state, amountSen) {
  const repayments = [...activeLoans(state), loanTerms(amountSen)].reduce((total, loan) => total + largestRepayment(loan), 0);
  if (repayments <= MAX_REPAYMENT_SEN) return { allowed: true, reason: null };
  return {
    allowed: false,
    reason: `You would repay ${formatMoney(repayments)} a month. The limit is ${formatMoney(MAX_REPAYMENT_SEN)}, so you can still afford your tiger's needs.`,
  };
}

// Returns one effect. Put it before the cost it pays for, because the money must arrive first.
// `details.amountOwedSen` is the total to repay, with the fee.
export function takeLoan(state, amountSen, reason) {
  const { allowed, reason: refusal } = canTakeLoan(state, amountSen);
  if (!allowed) throw new AppError(409, refusal);
  return { action: 'take_loan', details: loanTerms(amountSen), reason };
}

// What the next start of the month will take: { totalSen, loans: [{ loanId, amountSen, reason }] }.
export function getRepaymentDue(state) {
  const loans = activeLoans(state).map((loan) => ({
    loanId: loan.id,
    amountSen: isLastRepayment(loan) ? loan.amountOwedSen : loan.monthlyRepaymentSen,
    reason: loan.reason,
  }));
  return { totalSen: loans.reduce((total, loan) => total + loan.amountSen, 0), loans };
}

// Returns a list of effects, one for each active loan. Used at the start of each month, after the salary.
export function repayLoans(state) {
  return getRepaymentDue(state).loans.map(({ loanId, amountSen, reason }) => ({
    action: 'repay_loan',
    details: { loanId, amountSen },
    reason: `Loan repayment (${reason})`,
  }));
}
