// Which choices a player can take, and what a chosen one does.
// Rules: docs/member4-events.md, section 1. No database or HTTP here.
import { LOAN } from '../config/finance.js';
import { canAffordFromSavings } from '../finance/savings.js';
import { canTakeLoan, takeLoan } from '../finance/loans.js';
import { formatMoney } from '../lib/money.js';
import { AppError } from '../middleware/errors.js';
import { isFreeChoice } from './validate.js';

const BALANCE_NAMES = { needs: 'Needs', wants: 'Wants', savings: 'Savings' };

// The smallest starting balance each money target needs for the effects to run in order
// without going below 0, the same way the update function checks them.
// A loan's money goes into Needs first, so it can pay a Needs cost after it.
function balancesNeeded(effects) {
  const needed = {};
  const running = {};
  for (const effect of effects) {
    const [target, change] = effect.action === 'take_loan' ? ['needs', effect.amount_sen] : [effect.target, effect.change];
    if (!(target in BALANCE_NAMES)) continue;
    running[target] = (running[target] ?? 0) + change;
    needed[target] = Math.max(needed[target] ?? 0, -running[target]);
  }
  return needed;
}

// Returns { available, unavailableReason, note } for one stored choice.
function checkChoice(state, choice) {
  const loan = choice.effects.find((effect) => effect.action === 'take_loan');
  if (loan) {
    const { allowed, reason } = canTakeLoan(state, loan.amount_sen);
    if (!allowed) return { available: false, unavailableReason: reason };
  }

  for (const [target, amount] of Object.entries(balancesNeeded(choice.effects))) {
    const enough = target === 'savings' ? canAffordFromSavings(state, amount) : state.money[target] >= amount;
    if (!enough) {
      return {
        available: false,
        unavailableReason: `You need ${formatMoney(amount)} in ${BALANCE_NAMES[target]} for this. You have ${formatMoney(state.money[target])}.`,
      };
    }
  }

  if (!loan) return { available: true };
  const { amountOwedSen } = takeLoan(state, loan.amount_sen, loan.reason).details;
  return { available: true, note: `${formatMoney(amountOwedSen)} to repay over ${LOAN.repaymentMonths} months` };
}

// What the event screen shows for each choice, in position order.
// event.choices are the stored rows: { id, position, label, effects, ... }.
export function getChoiceOptions(state, event) {
  return [...event.choices]
    .sort((a, b) => a.position - b.position)
    .map((choice) => {
      const { available, unavailableReason, note } = checkChoice(state, choice);
      return {
        id: choice.id,
        position: choice.position,
        label: choice.label,
        free: isFreeChoice(choice),
        available,
        ...(unavailableReason && { unavailableReason }),
        ...(note && { note }),
      };
    });
}

// Turns the chosen option into the effects for the update function.
// Refuses a choice that is not in this event, or that the player cannot take now.
// Returns { choice, effects }, where choice is the stored row (label, resultText, lesson).
export function resolveChoice(state, event, choiceId) {
  const choice = event.choices.find((c) => c.id === Number(choiceId));
  if (!choice) throw new AppError(400, 'That choice is not part of this event.');

  const { available, unavailableReason } = checkChoice(state, choice);
  if (!available) throw new AppError(409, unavailableReason);

  // The stored loan only has its amount. Member 3's takeLoan adds the fee and repayments.
  const effects = choice.effects.map((effect) =>
    effect.action === 'take_loan' ? takeLoan(state, effect.amount_sen, effect.reason) : { ...effect });
  return { choice, effects };
}
