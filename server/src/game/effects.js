// Works out what a list of effects does to a game, without touching the database.
// How to write effects: docs/update-function.md
import { GOAL_REWARD_HAPPINESS } from '../config/finance.js';
import { STATS } from '../db/schema.js';
import { AppError } from '../middleware/errors.js';

const BALANCES = ['unallocated', 'needs', 'wants', 'savings'];
const BALANCE_NAMES = { unallocated: 'unallocated money', needs: 'Needs money', wants: 'Wants money', savings: 'savings' };

// Record actions set their own transaction type, so callers only name these.
const CALLER_TYPES = ['salary', 'budget', 'purchase', 'event'];

const isText = (value) => typeof value === 'string' && value.trim() !== '';

// These mistakes come from our own code, not from the player, so they are not AppErrors.
function requireValid(condition, message) {
  if (!condition) throw new TypeError(`Invalid effect: ${message}`);
}

function requireAmount(value, name) {
  requireValid(Number.isSafeInteger(value) && value > 0, `${name} must be a whole number of sen above 0`);
}

export function planEffects(state, effects, { type, itemKey } = {}) {
  requireValid(Array.isArray(effects), 'expected a list');
  requireValid(type === undefined || CALLER_TYPES.includes(type), `unknown type "${type}"`);
  requireValid((type === 'purchase') === (itemKey !== undefined), 'a purchase needs an itemKey, and nothing else has one');
  if (state.step === 'finished') throw new AppError(409, 'This game has finished.');

  const next = structuredClone(state);
  const moneyChanges = [];
  const statChanges = [];
  const updatedHoldings = new Set();

  function changeMoney(target, changeSen, reason, details) {
    if (changeSen === 0) return;
    if (BALANCES.includes(target)) {
      const balance = next.money[target] + changeSen;
      if (balance < 0) throw new AppError(409, `You don't have enough ${BALANCE_NAMES[target]} for this.`);
      requireValid(Number.isSafeInteger(balance), 'the balance is too large');
      next.money[target] = balance;
    }
    moneyChanges.push({ target, changeSen, reason, ...details });
  }

  function changeStat(stat, change, reason) {
    const before = next.stats[stat];
    next.stats[stat] = Math.min(100, Math.max(0, before + change));
    const realChange = next.stats[stat] - before;
    if (realChange !== 0) statChanges.push({ stat, change: realChange, reason });
  }

  function findActive(list, id, name) {
    const record = list.find((item) => item.id === id && item.status === 'active');
    if (!record) throw new AppError(409, `That ${name} is not active in this game.`);
    return record;
  }

  const actions = {
    take_loan({ amountBorrowedSen, amountOwedSen, monthlyRepaymentSen }, reason) {
      requireAmount(amountBorrowedSen, 'amountBorrowedSen');
      requireAmount(amountOwedSen, 'amountOwedSen');
      requireAmount(monthlyRepaymentSen, 'monthlyRepaymentSen');
      requireValid(amountOwedSen >= amountBorrowedSen, 'a loan cannot owe less than was borrowed');
      requireValid(monthlyRepaymentSen <= amountOwedSen, 'a repayment cannot be more than the loan');
      const loan = {
        gameId: state.id,
        amountBorrowedSen,
        amountOwedSen,
        monthlyRepaymentSen,
        monthTaken: state.month,
        reason,
        status: 'active',
      };
      next.loans.push(loan);
      changeMoney('needs', amountBorrowedSen, reason, { type: 'loan_taken', loan });
      changeMoney('debt', amountOwedSen, reason, { type: 'loan_taken', loan });
    },

    repay_loan({ loanId, amountSen }, reason) {
      requireAmount(amountSen, 'amountSen');
      const loan = findActive(next.loans, loanId, 'loan');
      requireValid(amountSen <= loan.amountOwedSen, 'a repayment cannot be more than is owed');
      changeMoney('unallocated', -amountSen, reason, { type: 'loan_repayment', loan });
      changeMoney('debt', -amountSen, reason, { type: 'loan_repayment', loan });
      loan.amountOwedSen -= amountSen;
      if (loan.amountOwedSen === 0) loan.status = 'paid';
    },

    buy_investment({ optionKey, amountSen }, reason) {
      requireValid(isText(optionKey), 'optionKey is missing');
      requireAmount(amountSen, 'amountSen');
      const investment = {
        gameId: state.id,
        optionKey,
        amountInvestedSen: amountSen,
        currentValueSen: amountSen,
        monthStarted: state.month,
        status: 'active',
        monthSold: null,
        saleValueSen: null,
      };
      changeMoney('savings', -amountSen, reason, { type: 'investment_buy', investment });
      changeMoney('investments', amountSen, reason, { type: 'investment_buy', investment });
      next.investments.push(investment);
    },

    sell_investment({ investmentId }, reason) {
      const investment = findActive(next.investments, investmentId, 'investment');
      const value = investment.currentValueSen;
      changeMoney('investments', -value, reason, { type: 'investment_sell', investment });
      changeMoney('savings', value, reason, { type: 'investment_sell', investment });
      Object.assign(investment, { status: 'sold', monthSold: state.month, saleValueSen: value });
    },

    update_investment_value({ investmentId, newValueSen }, reason) {
      requireValid(Number.isSafeInteger(newValueSen) && newValueSen >= 0, 'newValueSen must be 0 or more whole sen');
      requireValid(!updatedHoldings.has(investmentId), 'a holding can be updated only once a month');
      updatedHoldings.add(investmentId);
      const investment = findActive(next.investments, investmentId, 'investment');
      changeMoney('investments', newValueSen - investment.currentValueSen, reason, { type: 'investment_update', investment });
      investment.currentValueSen = newValueSen;
    },
  };

  // In order, so money must arrive before it is spent.
  for (const effect of effects) {
    requireValid(effect !== null && typeof effect === 'object', 'each effect must be an object');
    const { target, change, action, details, reason } = effect;
    requireValid(isText(reason), 'every effect needs a reason');
    requireValid((target === undefined) !== (action === undefined), 'use either a target or an action');

    if (action !== undefined) {
      requireValid(Object.hasOwn(actions, action), `unknown action "${action}"`);
      requireValid(details !== null && typeof details === 'object', `"${action}" needs details`);
      actions[action](details, reason);
      continue;
    }

    requireValid(Number.isSafeInteger(change), 'change must be a whole number');
    if (STATS.includes(target)) {
      changeStat(target, change, reason);
    } else {
      requireValid(BALANCES.includes(target), `unknown target "${target}"`);
      requireValid(type !== undefined, 'money changes need a type');
      changeMoney(target, change, reason, { type, itemKey });
    }
  }

  // Checked once at the end, so money that only passes through savings does not count.
  const goal = next.goals.find((item) => item.monthReached === null);
  const goalReached = goal !== undefined && next.money.savings >= goal.targetSen;
  if (goalReached) {
    goal.monthReached = state.month;
    changeStat('happiness', GOAL_REWARD_HAPPINESS, 'Savings goal reached!');
  }

  return { state: next, moneyChanges, statChanges, goalReached };
}
