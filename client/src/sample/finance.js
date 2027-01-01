// Pretend loans and investments for `npm run dev:sample`. The real rules are in server/src/finance/.
import { ApiError } from '../lib/api.js';

const FUNDS = [
  { key: 'steady', name: 'Steady Fund', risk: 'Low', outcomes: [{ chance: 80, change: 50 }, { chance: 20, change: 0 }] },
  { key: 'balanced', name: 'Balanced Fund', risk: 'Medium', outcomes: [{ chance: 25, change: -300 }, { chance: 50, change: 100 }, { chance: 25, change: 500 }] },
  { key: 'growth', name: 'Growth Fund', risk: 'High', outcomes: [{ chance: 30, change: -1000 }, { chance: 35, change: 200 }, { chance: 35, change: 1200 }] },
];

const needsBudget = (game, text) => {
  if (game.step !== 'budget') throw new ApiError(409, `You can only ${text} while planning your budget.`);
};

// Splits the sample's investment total into two holdings: one ready to sell, one still locked.
function holdingsOf(game) {
  const total = game.records.at(-1)?.investmentsValue ?? 0;
  if (!game.holdings) {
    const ready = Math.round(total * 0.6);
    const describe = (id, name, value, change, monthStarted) =>
      ({ id, name, value, invested: value - change, monthStarted, monthSold: null, sold: false, sellableFrom: monthStarted + 3 });
    game.holdings = total === 0 ? [] : [
      describe(1, 'Growth Fund', ready, 3_200, Math.max(1, game.month - 5)),
      describe(2, 'Balanced Fund', total - ready, -450, Math.max(1, game.month - 1)),
    ];
  }
  return game.holdings.map((holding) => ({ ...holding, locked: !holding.sold && game.month < holding.sellableFrom }));
}

/** The lists the finance screen needs, added to the sample's totals. */
export function describeSampleFinance(game, totals) {
  const base = totals.goal?.reached ? Math.max(totals.goal.target, totals.savings) : 0;
  const { totalDebt, nextRepayment } = totals;
  return {
    ...totals,
    month: game.month,
    step: game.step,
    goalRange: { min: Math.max(base + 200_000, totals.savings + 66_667), max: Math.max(base, totals.savings) + 600_000 },
    loans: totalDebt > 0 ? [{ id: 1, reason: 'Borrowed for the vet', borrowed: 30_000, owed: totalDebt, nextRepayment }] : [],
    investments: holdingsOf(game),
    lockMonths: 3,
    funds: FUNDS,
  };
}

export function setSampleGoal(game, target) {
  needsBudget(game, 'set a goal');
  game.goalTarget = target;
  const last = game.records.at(-1);
  if (last) Object.assign(last, { goalReached: false, goalPercent: Math.floor((last.savingsBalance / target) * 100) });
  for (const record of game.records) record.goalReached = false;
}

export function sellSampleHolding(game, id) {
  needsBudget(game, 'sell investments');
  const holding = holdingsOf(game).find((item) => item.id === Number(id));
  if (!holding || holding.sold) throw new ApiError(409, 'You have already sold this investment.');
  if (holding.locked) throw new ApiError(409, `This investment is locked. You can sell it from month ${holding.sellableFrom}.`);
  Object.assign(game.holdings.find((item) => item.id === holding.id), { sold: true, monthSold: game.month });
  const last = game.records.at(-1);
  last.savingsBalance += holding.value;
  last.investmentsValue -= holding.value;
  return [{ target: 'savings', change: holding.value, reason: `Sold ${holding.name}` }];
}
