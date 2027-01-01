// A pretend Care step for `npm run dev:sample`, so the pet home screen has something to show.
// The real rules are on the server, in server/src/pet/rules.js.
import { ApiError } from '../lib/api.js';

/** Turns a sample game at the end of a month into one in the first week of the next month's Care. */
export function startSampleCare(game) {
  return {
    ...game,
    month: game.month + 1,
    step: 'care',
    week: 1,
    stats: { hunger: 55, cleanliness: 62, happiness: 76, health: 82 },
    money: { unallocated: 0, needs: 42_000, wants: 15_000, savings: game.records.at(-1).savingsBalance },
  };
}

export const problemsOf = ({ hunger, cleanliness, health }) =>
  [health < 50 && 'sick', hunger < 40 && 'hungry', cleanliness < 40 && 'dirty'].filter(Boolean);

export const petStateOf = (stats) => problemsOf(stats)[0] ?? (stats.happiness >= 70 ? 'happy' : 'healthy');

/** Changes the game and returns what changed. */
export function endSampleWeek(game, week) {
  if (game.step !== 'care') throw new ApiError(409, 'You can only end a week while caring for your tiger.');
  if (week !== game.week) throw new ApiError(409, `It is week ${game.week} now. Nothing was changed.`);

  const statChanges = [];
  const change = (target, amount, reason) => {
    game.stats[target] += amount;
    statChanges.push({ target, change: amount, reason });
  };
  change('hunger', -10, 'A week went by and your tiger got hungrier');
  change('cleanliness', -8, 'A week went by and your tiger got a little dirtier');
  change('happiness', -7, 'A week went by and your tiger wants some fun');
  const problems = problemsOf(game.stats).filter((name) => name !== 'sick');
  for (const name of problems) change('health', -3, `Your tiger is ${name}, so its health went down`);
  for (const name of problems) change('happiness', -5, `Your tiger is too ${name} to play`);
  if (problems.length === 0) change('health', 4, 'Your tiger is fed, clean and cared for');

  if (week < 4) game.week += 1;
  else Object.assign(game, { step: 'event', week: null });
  return statChanges;
}
