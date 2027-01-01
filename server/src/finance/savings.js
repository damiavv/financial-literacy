// Paying from savings, which is also the emergency fund. Rules: docs/member3-interface.md, section 2.
import { AppError } from '../middleware/errors.js';
import { formatRm } from './format.js';

// Savings must cover the whole cost.
export const canAffordFromSavings = (state, amountSen) => state.money.savings >= amountSen;

// Returns one effect.
export function payFromSavings(state, amountSen, reason) {
  if (!canAffordFromSavings(state, amountSen)) {
    throw new AppError(409, `You need ${formatRm(amountSen)} in Savings for this. You have ${formatRm(state.money.savings)}.`);
  }
  return { target: 'savings', change: -amountSen, reason };
}
