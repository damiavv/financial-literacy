// Player evaluation. Plain function with no HTTP or database, written to be moved
// into the Express server unchanged: the real game must score on the server.
//
// TODO: placeholder. The "Balanced" split is Member 5's proposal; the team has only
// decided that happiness and health must count.
export const EVALUATION_CONFIG = {
  points: { health: 20, happiness: 20, cushion: 20, debt: 20, growth: 20 },
  cushionTargetSalaries: 1, // savings worth this many monthly salaries earn full points
  debtLimitSalaries: 1, // debt worth this many monthly salaries earns no points
  growthTargetSalariesPerYear: 1, // net worth growth per 12 months for full points
  levels: [
    { min: 85, name: 'Thriving', message: 'You looked after your tiger and your money at the same time.' },
    { min: 70, name: 'Steady', message: 'Your habits are working. One small change could take you further.' },
    { min: 50, name: 'Growing', message: 'You have a good base. Look at the lowest bar below for your next step.' },
    { min: 0, name: 'Finding your feet', message: 'Every month is a fresh start, and your tiger is still with you.' },
  ],
};

const TIPS = {
  health: 'Buy food and soap every week, even in a tight month. It costs less than catching up.',
  happiness: 'Set aside a little for Wants each month. Small treats keep your tiger cheerful.',
  cushion: 'Put some money into Savings each month, so a surprise bill is easier to handle.',
  debt: 'Build up savings before the next surprise, so you can borrow less.',
  growth: 'Leave some money unspent each month. Small amounts add up over a year.',
};

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const average = (list) => list.reduce((sum, n) => sum + n, 0) / list.length;

/**
 * @param {object} input all money in sen
 * @param {number} input.monthlySalary
 * @param {{health:number, happiness:number}[]} input.records one per month in the period
 * @param {number} input.savings at the end of the period
 * @param {number} input.debt at the end of the period
 * @param {number} input.netWorthStart
 * @param {number} input.netWorthEnd
 */
export function evaluatePlayer(input, config = EVALUATION_CONFIG) {
  const { monthlySalary, records, savings, debt, netWorthStart, netWorthEnd } = input;
  if (!records.length) throw new Error('An evaluation needs at least one month');
  if (!(monthlySalary > 0)) throw new Error('An evaluation needs a monthly salary');

  const growthTarget = monthlySalary * config.growthTargetSalariesPerYear * (records.length / 12);
  const shares = {
    health: clamp01(average(records.map((r) => r.health)) / 100),
    happiness: clamp01(average(records.map((r) => r.happiness)) / 100),
    cushion: clamp01(savings / (monthlySalary * config.cushionTargetSalaries)),
    debt: clamp01(1 - debt / (monthlySalary * config.debtLimitSalaries)),
    growth: clamp01((netWorthEnd - netWorthStart) / growthTarget),
  };
  const labels = {
    health: ['Tiger health', 'Average health over the period'],
    happiness: ['Tiger happiness', 'Average happiness over the period'],
    cushion: ['Savings cushion', "Savings compared with one month's salary"],
    debt: ['Low debt', "What you owe compared with one month's salary"],
    growth: ['Growth', 'How much your net worth grew'],
  };

  const parts = Object.entries(config.points).map(([id, max]) => ({
    id,
    label: labels[id][0],
    reason: labels[id][1],
    points: Math.round(shares[id] * max),
    max,
  }));
  const score = parts.reduce((sum, p) => sum + p.points, 0);
  const level = config.levels.find((l) => score >= l.min);
  const weakest = parts.reduce((low, p) => (p.points / p.max < low.points / low.max ? p : low));

  return {
    score,
    maxScore: parts.reduce((sum, p) => sum + p.max, 0),
    level: level.name,
    message: level.message,
    parts,
    tip: weakest.points === weakest.max
      ? 'Full marks everywhere. Keep the same balance going.'
      : TIPS[weakest.id],
  };
}
