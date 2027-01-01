// Finance numbers. The rules behind them are in docs/member3-interface.md.

export const GOAL_REWARD_HAPPINESS = 20;
// TODO: placeholder, to test in play. Goals are this many monthly salaries.
export const GOAL_SALARIES = { min: 1, max: 3 };
// A goal must be at least this share of a salary above current savings: one third.
export const GOAL_GAP_SALARY_DIVISOR = 3;

export const LOAN = {
  feePercent: 10,
  repaymentMonths: 3,
  maxRepaymentPercentOfSalary: 30,
};

export const MIN_INVESTMENT_SEN = 1_000;
export const INVESTMENT_LOCK_MONTHS = 3;

// Made-up game values, not real market figures. Never present them as real.
// Each month a holding gets one outcome. `chance` is in percent and adds up to 100 for each fund.
// `change` is in basis points, to avoid decimals: 50 = +0.5%.
export const FUNDS = {
  steady: {
    name: 'Steady Fund',
    risk: 'low',
    outcomes: [{ chance: 80, change: 50 }, { chance: 20, change: 0 }],
  },
  balanced: {
    name: 'Balanced Fund',
    risk: 'medium',
    outcomes: [{ chance: 25, change: -300 }, { chance: 50, change: 100 }, { chance: 25, change: 500 }],
  },
  growth: {
    name: 'Growth Fund',
    risk: 'high',
    outcomes: [{ chance: 30, change: -1000 }, { chance: 35, change: 200 }, { chance: 35, change: 1200 }],
  },
};
