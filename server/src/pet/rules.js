// The pet's weekly changes and its state. Rules: docs/member3-pet-rules.md.
// No database or HTTP here. Each function reads the game state and never changes it.
import { HAPPY_FROM, HEALTH_CHECK, PROBLEM_BELOW, WEEKLY_DROP } from '../config/pet.js';

const DROP_REASONS = {
  hunger: 'A week went by and your tiger got hungrier',
  cleanliness: 'A week went by and your tiger got a little dirtier',
  happiness: 'A week went by and your tiger wants some fun',
};

const LOW_REASONS = {
  hunger: { health: 'Your tiger is hungry, so its health went down', happiness: 'Your tiger is too hungry to play' },
  cleanliness: { health: 'Your tiger is dirty, so its health went down', happiness: 'Your tiger is too dirty to play' },
};

// Every problem, in the order the pet shows them.
const PROBLEMS = [
  { name: 'sick', stat: 'health' },
  { name: 'hungry', stat: 'hunger' },
  { name: 'dirty', stat: 'cleanliness' },
];

const isLow = (stats, stat) => stats[stat] < PROBLEM_BELOW[stat];

// Returns the effects for the end of a week of Care.
// A stat already at or below its stopping point is left alone, never raised.
export function applyWeeklyDrop({ stats }) {
  return Object.entries(WEEKLY_DROP)
    .map(([stat, { drop, stopsAt }]) => ({ stat, loss: Math.min(drop, stats[stat] - stopsAt) }))
    .filter(({ loss }) => loss > 0)
    .map(({ stat, loss }) => ({ target: stat, change: -loss, reason: DROP_REASONS[stat] }));
}

// Returns the effects of the weekly health check.
// It needs the state after the weekly drop, so apply the drop first.
export function checkHealth({ stats }) {
  const lowStats = ['hunger', 'cleanliness'].filter((stat) => isLow(stats, stat));

  if (lowStats.length === 0) {
    return stats.happiness < HEALTH_CHECK.unhappyBelow
      ? [{ target: 'health', change: HEALTH_CHECK.gainWhenUnhappy, reason: 'Your tiger is fed and clean. It would recover faster if it were happier' }]
      : [{ target: 'health', change: HEALTH_CHECK.gain, reason: 'Your tiger is fed, clean and cared for' }];
  }

  return [
    ...lowStats.map((stat) => ({
      target: 'health',
      change: stats[stat] < HEALTH_CHECK.veryLowBelow ? -HEALTH_CHECK.lossWhenVeryLow : -HEALTH_CHECK.lossWhenLow,
      reason: LOW_REASONS[stat].health,
    })),
    ...lowStats.map((stat) => ({
      target: 'happiness',
      change: -HEALTH_CHECK.happinessLoss,
      reason: LOW_REASONS[stat].happiness,
    })),
  ];
}

// Returns the one state to draw, and every current problem ('sick', 'hungry', 'dirty').
// Worked out from the stats each time, and never stored.
export function getPetState({ stats }) {
  const problems = PROBLEMS.filter(({ stat }) => isLow(stats, stat)).map(({ name }) => name);
  const petState = problems[0] ?? (stats.happiness >= HAPPY_FROM ? 'happy' : 'healthy');
  return { petState, problems };
}
