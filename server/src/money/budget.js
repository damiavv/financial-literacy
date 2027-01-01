import { formatMoney } from '../lib/money.js';
import { AppError } from '../middleware/errors.js';

function checkAmount(value, name) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new AppError(400, `The amount for ${name} must be RM0 or more, with at most 2 decimal places.`);
  }
  return value;
}

// Turns the player's split into effects, or refuses it with a reason.
// split: { needs, wants, savings, investment: { option, amount } or null }, in sen.
// `finance` is Member 3's: { investmentOptions, minInvestmentSen, buyInvestment }. Without it,
// investing is refused and everything else works.
export function budgetEffects(state, split, finance) {
  if (state.step !== 'budget') throw new AppError(409, "This month's budget is already set.");

  const needs = checkAmount(split?.needs, 'Needs');
  const wants = checkAmount(split?.wants, 'Wants');
  const savings = checkAmount(split?.savings, 'Savings');
  const invested = split.investment ? checkAmount(split.investment.amount, 'Investments') : 0;

  if (invested > 0) {
    if (!finance) throw new AppError(409, "Investing isn't open yet.");
    if (!finance.investmentOptions.some(({ key }) => key === split.investment.option)) {
      throw new AppError(400, 'Please choose a fund for your investment.');
    }
    if (invested < finance.minInvestmentSen) {
      throw new AppError(400, `The smallest investment is ${formatMoney(finance.minInvestmentSen)}.`);
    }
  }

  const { money } = state;
  const left = money.unallocated - (needs + wants + savings + invested);
  if (left > 0) throw new AppError(400, `You still have ${formatMoney(left)} left to budget.`);
  if (left < 0) throw new AppError(400, `That is ${formatMoney(-left)} more than you have. Try lowering an amount.`);

  const effects = [
    { target: 'unallocated', change: -money.unallocated, reason: 'You planned your budget' },
    { target: 'needs', change: needs, reason: 'Set aside for Needs' },
    { target: 'wants', change: wants, reason: 'Set aside for Wants' },
    { target: 'savings', change: savings, reason: 'Added to Savings' },
    { target: 'savings', change: invested, reason: 'Set aside to invest' },
  ].filter(({ change }) => change !== 0);

  if (invested > 0) {
    // Investment money passes through Savings, so Member 3's rule sees it there.
    const funded = {
      ...state,
      money: { unallocated: 0, needs: money.needs + needs, wants: money.wants + wants, savings: money.savings + savings + invested },
    };
    effects.push(finance.buyInvestment(funded, split.investment.option, invested));
  }
  return effects;
}
