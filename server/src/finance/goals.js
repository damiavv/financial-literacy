// The savings goal. Rules: docs/member3-interface.md, section 3.
// The reward is given by the update function, not here.
import { MONTHLY_SALARY_SEN } from '../config/economy.js';
import { GOAL_GAP_SALARY_DIVISOR, GOAL_SALARIES } from '../config/finance.js';
import { formatRm } from './format.js';

const lastReachedGoal = (state) => state.goals.filter((goal) => goal.monthReached !== null).at(-1);

// The targets the player can choose now: { minSen, maxSen }. Nothing is allowed when min is above max.
export function getGoalRange(state) {
  const { savings } = state.money;
  const reached = lastReachedGoal(state);
  // Later goals start higher, so moving the same money around cannot earn the reward twice.
  const base = reached ? Math.max(reached.targetSen, savings) : 0;
  return {
    minSen: Math.max(base + GOAL_SALARIES.min * MONTHLY_SALARY_SEN, savings + Math.ceil(MONTHLY_SALARY_SEN / GOAL_GAP_SALARY_DIVISOR)),
    maxSen: base + GOAL_SALARIES.max * MONTHLY_SALARY_SEN,
  };
}

// For setting a new goal and for changing one. Returns { allowed, reason }.
export function validateGoal(state, targetSen) {
  const refuse = (reason) => ({ allowed: false, reason });
  if (state.step !== 'budget') return refuse('You can only set a goal while planning your budget.');
  if (!Number.isSafeInteger(targetSen)) return refuse('Please enter an amount of money for your goal.');

  const { minSen, maxSen } = getGoalRange(state);
  if (minSen > maxSen) return refuse(`You have already saved too much for a first goal. The highest is ${formatRm(maxSen)}.`);
  if (targetSen < minSen || targetSen > maxSen) return refuse(`Choose a goal from ${formatRm(minSen)} to ${formatRm(maxSen)}.`);
  return { allowed: true, reason: null };
}

// The goal the player is saving for, or else the last one they reached. Null when there is none.
// All amounts are in sen.
export function getGoalProgress(state) {
  const goal = state.goals.find(({ monthReached }) => monthReached === null) ?? lastReachedGoal(state);
  if (!goal) return null;
  const saved = state.money.savings;
  return {
    target: goal.targetSen,
    saved,
    percent: Math.min(100, Math.floor((saved / goal.targetSen) * 100)),
    reached: goal.monthReached !== null,
    monthReached: goal.monthReached,
  };
}
