// Pet numbers. The rules behind them are in docs/member3-pet-rules.md.
// TODO: placeholder. Every number here is a first guess to test in play.
export const STARTING_STATS = { hunger: 80, cleanliness: 80, happiness: 80, health: 90 };

// At the end of every week of Care, each stat falls by `drop`, but not below `stopsAt`.
export const WEEKLY_DROP = {
  hunger: { drop: 10, stopsAt: 20 },
  cleanliness: { drop: 8, stopsAt: 20 },
  happiness: { drop: 7, stopsAt: 0 },
};

// A stat below its limit is a problem: the pet is sick, hungry or dirty.
export const PROBLEM_BELOW = { health: 50, hunger: 40, cleanliness: 40 };
export const HAPPY_FROM = 70;

export const HEALTH_CHECK = {
  gain: 4, // fed, clean and not too unhappy
  gainWhenUnhappy: 3,
  unhappyBelow: 40,
  // For each of hunger and cleanliness that is low:
  lossWhenLow: 3,
  lossWhenVeryLow: 4,
  veryLowBelow: 20,
  happinessLoss: 5,
};
