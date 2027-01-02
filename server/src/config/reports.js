// A report comes after every this many months. Finishing the game is offered with it.
export const MONTHS_PER_REPORT = 12;

// The five parts and their points were approved by Member 1.
export const EVALUATION_CONFIG = {
  points: { health: 20, happiness: 20, cushion: 20, debt: 20, growth: 20 },
  // TODO: placeholder. These three targets are first guesses, to adjust after testing in play.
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
