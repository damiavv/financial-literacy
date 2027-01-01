// Buying, selling and updating investments. Rules: docs/member3-interface.md, section 5.
// No database or HTTP here. Each function reads the game state and never changes it.
import { FUNDS, INVESTMENT_LOCK_MONTHS, MIN_INVESTMENT_SEN } from '../config/finance.js';
import { AppError } from '../middleware/errors.js';
import { formatMoney } from '../lib/money.js';
import { formatPercentChange } from './format.js';

function requireBudgetStep(state, action) {
  if (state.step !== 'budget') throw new AppError(409, `You can only ${action} investments while planning your budget.`);
}

// Returns one effect. Put it after the effect that moves the money into Savings.
export function buyInvestment(state, optionKey, amountSen) {
  requireBudgetStep(state, 'buy');
  if (typeof optionKey !== 'string' || !Object.hasOwn(FUNDS, optionKey)) throw new AppError(400, 'Please choose a fund to invest in.');
  if (!Number.isSafeInteger(amountSen) || amountSen < MIN_INVESTMENT_SEN) {
    throw new AppError(400, `The smallest amount you can invest is ${formatMoney(MIN_INVESTMENT_SEN)}.`);
  }
  return { action: 'buy_investment', details: { optionKey, amountSen }, reason: `Invested in ${FUNDS[optionKey].name}` };
}

// What Member 2's budget needs to offer investing.
export const investing = {
  investmentOptions: Object.entries(FUNDS).map(([key, { name, risk }]) => ({ key, name, risk })),
  minInvestmentSen: MIN_INVESTMENT_SEN,
  buyInvestment,
};

// Bought in month 1 -> updated at the end of months 1, 2 and 3 -> can be sold from month 4.
export const sellableFromMonth = (investment) => investment.monthStarted + INVESTMENT_LOCK_MONTHS;

// Returns one effect. The whole holding is sold.
export function sellInvestment(state, investmentId) {
  requireBudgetStep(state, 'sell');
  const investment = state.investments.find(({ id }) => id === investmentId);
  if (!investment) throw new AppError(404, "We couldn't find that investment.");
  if (investment.status === 'sold') throw new AppError(409, 'You have already sold this investment.');
  const month = sellableFromMonth(investment);
  if (state.month < month) throw new AppError(409, `This investment is locked. You can sell it from month ${month}.`);

  const { name } = FUNDS[investment.optionKey];
  return {
    action: 'sell_investment',
    details: { investmentId },
    reason: `Sold ${name}: you put in ${formatMoney(investment.amountInvestedSen)} and got back ${formatMoney(investment.currentValueSen)}`,
  };
}

function pickOutcome(outcomes, random) {
  let roll = random() * 100;
  for (const outcome of outcomes) {
    if (roll < outcome.chance) return outcome;
    roll -= outcome.chance;
  }
  return outcomes.at(-1);
}

function describeMonth(name, change) {
  if (change === 0) return `${name} stayed the same this month`;
  return `${name} had a ${change > 0 ? 'good' : 'bad'} month: ${formatPercentChange(change)}`;
}

// Returns a list of effects, one for each active holding. Used once a month, after the life event.
// random: returns a number from 0 up to (not including) 1; tests pass a fixed one.
export function updateInvestments(state, random = Math.random) {
  return state.investments
    .filter((investment) => investment.status === 'active')
    .map((investment) => {
      const { name, outcomes } = FUNDS[investment.optionKey];
      const { change } = pickOutcome(outcomes, random);
      return {
        action: 'update_investment_value',
        details: { investmentId: investment.id, newValueSen: Math.round((investment.currentValueSen * (10_000 + change)) / 10_000) },
        reason: describeMonth(name, change),
      };
    });
}
