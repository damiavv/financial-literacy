// Limits for life events, checked by validateEvent whenever an event is saved.
// The rules behind them are in docs/member4-events.md, section 6.
// TODO: placeholder. Every number here is a first guess to test in play.

export const EVENT_LIMITS = {
  titleLength: 60,
  descriptionLength: 300,
  labelLength: 60,
  resultTextLength: 200,
  lessonLength: 200,
  reasonLength: 120,
  maxEffectsPerChoice: 6,
  // Money changes, in sen: RM1,000 out to RM500 in.
  minMoneyChangeSen: -100000,
  maxMoneyChangeSen: 50000,
  minStatChange: -60,
  maxStatChange: 30,
};
