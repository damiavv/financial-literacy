// A pretend server for `npm run dev:sample`, so these screens can be built and
// demonstrated before the real API exists. Every figure is made up, and nothing is
// saved: refreshing the page resets it.
import { buildReport } from '../../../server/src/reports/report.js';
import { ApiError } from '../lib/api.js';
import { endSampleWeek, petStateOf, problemsOf, startSampleCare } from './care.js';
import { describeSampleFinance, sellSampleHolding, setSampleGoal } from './finance.js';

const SALARY = 200_000; // TODO: placeholder, salary is Member 2's decision

// Event money in sen, by month: paid from savings, borrowed, or a bonus.
const PAID = { 3: 8_000, 8: 22_000, 13: 15_000, 17: 46_000, 21: 9_000 };
const BORROWED = { 5: 30_000, 15: 45_000 };
const BONUS = { 6: 12_000, 11: 20_000, 19: 15_000, 24: 10_000 };
const FUND_MOVES = [100, 100, -300, 500, 100, 500, -300, 100, 100, 500, 100, -300]; // basis points

/** Plays a sample game so that the money in every month adds up. */
export function makeRecords(months, { goalTarget = null } = {}) {
  const records = [];
  const loans = [];
  let savings = 0, investments = 0, unallocated = 0, goalReached = false;
  let happiness = 78, health = 88;

  for (let month = 1; month <= months; month += 1) {
    let repaymentPaid = 0;
    for (const loan of loans) {
      const pay = loan.left > 1 ? loan.monthly : loan.owed;
      if (loan.owed > 0) { loan.owed -= pay; loan.left -= 1; repaymentPaid += pay; }
    }
    const budget = SALARY + unallocated - repaymentPaid;
    const spentNeeds = 98_000 + ((month * 7) % 5) * 2_500;
    const spentWants = 26_000 + ((month * 5) % 7) * 3_000;
    const invested = month >= 4 && month % 3 === 1 ? 20_000 : 0;
    const addedToSavings = budget - spentNeeds - spentWants - invested;

    savings += addedToSavings - (PAID[month] ?? 0);
    unallocated = BONUS[month] ?? 0;
    if (BORROWED[month]) {
      const owed = Math.round(BORROWED[month] * 1.1);
      loans.push({ owed, left: 3, monthly: Math.floor(owed / 3) });
    }
    investments = Math.round((investments + invested) * (1 + FUND_MOVES[month % 12] / 10_000));
    if (goalTarget && savings >= goalTarget) goalReached = true;

    const hardMonth = PAID[month] || BORROWED[month];
    health = Math.min(100, Math.max(0, health + (hardMonth ? -18 : 9)));
    happiness = Math.min(100, Math.max(0, happiness + Math.round((spentWants - 34_000) / 700) + (hardMonth ? -6 : 3)));

    const debtOwed = loans.reduce((total, loan) => total + loan.owed, 0);
    records.push({
      month, salary: SALARY, repaymentPaid, spentNeeds, spentWants, addedToSavings, invested,
      savingsBalance: savings, investmentsValue: investments, debtOwed, unallocated,
      netWorth: savings + investments - debtOwed,
      goalPercent: goalTarget ? Math.min(100, Math.floor((savings / goalTarget) * 100)) : null,
      goalReached,
      hunger: 60 + ((month * 11) % 35), cleanliness: 58 + ((month * 13) % 38), happiness, health,
    });
  }
  return records;
}

function makeGame(id, months, step, goalTarget) {
  const records = makeRecords(months, { goalTarget });
  return { id, month: Math.max(1, months), step, goalTarget, records };
}

const games = new Map([
  ['1', makeGame('1', 24, 'result', 500_000)],
  ['2', makeGame('2', 5, 'result', null)],
  ['3', startSampleCare(makeGame('3', 5, 'result', 500_000))],
]);

function goalOf(game) {
  if (!game.goalTarget) return null;
  const last = game.records.at(-1);
  return {
    target: game.goalTarget,
    saved: last?.savingsBalance ?? 0,
    percent: last?.goalPercent ?? 0,
    reached: last?.goalReached ?? false,
    monthReached: game.records.find((r) => r.goalReached)?.month ?? null,
  };
}

function summary(game) {
  const last = game.records.at(-1);
  const stats = game.stats ?? (last
    ? { hunger: last.hunger, cleanliness: last.cleanliness, happiness: last.happiness, health: last.health }
    : { hunger: 80, cleanliness: 80, happiness: 80, health: 90 });
  return {
    id: game.id,
    month: game.month,
    step: game.step,
    week: game.week ?? null,
    yearlyReportDue: game.step === 'result' && game.month % 12 === 0,
    stats,
    petState: petStateOf(stats),
    problems: problemsOf(stats),
    money: game.money ?? { unallocated: last?.unallocated ?? SALARY, needs: 0, wants: 0, savings: last?.savingsBalance ?? 0 },
  };
}

function finance(game) {
  const last = game.records.at(-1);
  return describeSampleFinance(game, {
    savings: last?.savingsBalance ?? 0,
    totalInvestments: last?.investmentsValue ?? 0,
    totalDebt: last?.debtOwed ?? 0,
    nextRepayment: Math.min(last?.debtOwed ?? 0, 11_000), // one part of the loan in month 5
    unallocated: last?.unallocated ?? SALARY,
    netWorth: last ? last.netWorth + last.unallocated : SALARY,
    goal: goalOf(game),
  });
}

export async function handleSampleRequest(method, path, body) {
  await new Promise((resolve) => setTimeout(resolve, 150));
  if (!path.startsWith('/games')) throw new ApiError(409, "Accounts aren't part of the sample data. Run the real server to try them.");
  const [, id, ...rest] = path.split('/').filter(Boolean);
  const route = `${method} ${rest.join('/')}`;

  if (!id) {
    if (method === 'GET') return { games: [...games.values()].map(summary) };
    const created = makeGame(String(games.size + 1), 0, 'budget', null);
    games.set(created.id, created);
    return summary(created);
  }

  const game = games.get(id);
  if (!game) throw new ApiError(404, "We couldn't find this game.");
  const report = (type) => buildReport(type, { records: game.records, monthlySalary: SALARY, goal: goalOf(game) });

  if (method === 'POST' && rest[0] === 'investments') {
    const changes = sellSampleHolding(game, rest[1]);
    return { finance: finance(game), changes, goalReached: false };
  }

  switch (route) {
    case 'GET ': return summary(game);
    case 'POST care/end-week': {
      const statChanges = endSampleWeek(game, body?.week);
      return { game: summary(game), statChanges };
    }
    case 'GET finance': return finance(game);
    case 'PUT finance/goal':
      setSampleGoal(game, body?.target);
      return finance(game);
    case 'GET finance/history': return { records: game.records };
    case 'GET reports/yearly':
      if (!summary(game).yearlyReportDue) throw new ApiError(409, 'Your yearly report is ready after every 12th month.');
      return report('yearly');
    case 'GET reports/final':
      if (game.step !== 'finished') throw new ApiError(409, 'Your final report is ready once you finish the game.');
      return report('final');
    case 'POST next-month':
      if (game.step !== 'result') throw new ApiError(409, 'This month is not over yet.');
      game.month += 1;
      game.step = 'budget';
      return summary(game);
    case 'POST finish':
      if (!summary(game).yearlyReportDue) throw new ApiError(409, 'You can finish the game after a yearly report.');
      game.step = 'finished';
      return summary(game);
    default: throw new ApiError(404, "We couldn't find that page.");
  }
}
