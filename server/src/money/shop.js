import { SHOP_ITEMS } from '../config/economy.js';
import { formatMoney } from '../lib/money.js';
import { AppError } from '../middleware/errors.js';
import { getPetState } from '../pet/rules.js';

const BALANCE_NAMES = { needs: 'Needs', wants: 'Wants' };

// Why the player cannot buy this now, or null if they can.
function whyNot({ step, money }, item) {
  if (step !== 'care') return 'The shop is open during the four weeks of care.';
  const balance = money[item.paidFrom];
  if (balance >= item.priceSen) return null;
  return `${item.name} costs ${formatMoney(item.priceSen)}, but you have ${formatMoney(balance)} in ${BALANCE_NAMES[item.paidFrom]}.`;
}

// Turns one purchase into effects, or refuses it with a reason.
// The week stops an old page from buying in the wrong week.
export function purchaseEffects(state, { itemKey, week } = {}) {
  const item = SHOP_ITEMS.find(({ key }) => key === itemKey);
  if (!item) throw new AppError(400, "The shop doesn't sell that.");
  if (state.step === 'care' && week !== state.week) {
    throw new AppError(409, 'A new week has started. Refresh the shop, then try again.');
  }
  const problem = whyNot(state, item);
  if (problem) throw new AppError(409, problem);

  return [
    { target: item.paidFrom, change: -item.priceSen, reason: `Bought: ${item.name}` },
    { target: item.stat, change: item.change, reason: item.reason },
  ];
}

// What the shop screen shows.
export function describeShop(state) {
  const { month, step, week, stats, money } = state;
  return {
    month,
    week,
    open: step === 'care',
    stats,
    ...getPetState(state),
    money: { needs: money.needs, wants: money.wants },
    items: SHOP_ITEMS.map((item) => ({
      key: item.key,
      name: item.name,
      description: item.description,
      price: item.priceSen,
      paidFrom: item.paidFrom,
      stat: item.stat,
      change: item.change,
      unavailable: whyNot(state, item),
    })),
  };
}
