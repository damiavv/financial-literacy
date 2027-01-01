import { describe, expect, it } from 'vitest';
import { STARTING_STATS } from '../src/config/pet.js';
import { planEffects } from '../src/game/effects.js';
import { applyWeeklyDrop, checkHealth, getPetState } from '../src/pet/rules.js';

const stateWith = (stats) => ({ stats: { hunger: 80, cleanliness: 80, happiness: 80, health: 90, ...stats } });
const changes = (effects) => effects.map(({ target, change }) => [target, change]);

describe('applyWeeklyDrop', () => {
  it('lowers fullness, cleanliness and happiness, but not health', () => {
    expect(changes(applyWeeklyDrop(stateWith()))).toEqual([['hunger', -10], ['cleanliness', -8], ['happiness', -7]]);
  });

  it('stops at 20 for hunger and cleanliness, and at 0 for happiness', () => {
    const state = stateWith({ hunger: 25, cleanliness: 21, happiness: 3 });
    expect(changes(applyWeeklyDrop(state))).toEqual([['hunger', -5], ['cleanliness', -1], ['happiness', -3]]);
  });

  it('leaves a stat at or below its stopping point alone', () => {
    expect(applyWeeklyDrop(stateWith({ hunger: 20, cleanliness: 4, happiness: 0 }))).toEqual([]);
  });
});

describe('checkHealth', () => {
  it.each([
    ['fed, clean and happy', { hunger: 40, cleanliness: 40, happiness: 40 }, [['health', 4]]],
    ['fed and clean but unhappy', { hunger: 40, cleanliness: 40, happiness: 39 }, [['health', 3]]],
    ['hungry', { hunger: 39 }, [['health', -3], ['happiness', -5]]],
    ['dirty', { cleanliness: 20 }, [['health', -3], ['happiness', -5]]],
    ['very hungry', { hunger: 19 }, [['health', -4], ['happiness', -5]]],
    ['hungry and very dirty', { hunger: 20, cleanliness: 19 }, [['health', -3], ['health', -4], ['happiness', -5], ['happiness', -5]]],
  ])('%s', (name, stats, expected) => {
    expect(changes(checkHealth(stateWith(stats)))).toEqual(expected);
  });

  it('says which problem caused each loss', () => {
    const reasons = checkHealth(stateWith({ hunger: 30, cleanliness: 30 })).map(({ reason }) => reason);
    expect(reasons).toEqual([
      expect.stringContaining('hungry'),
      expect.stringContaining('dirty'),
      expect.stringContaining('hungry'),
      expect.stringContaining('dirty'),
    ]);
  });
});

describe('getPetState', () => {
  it.each([
    [{}, 'happy', []],
    [{ happiness: 70 }, 'happy', []],
    [{ happiness: 69 }, 'healthy', []],
    [{ happiness: 0 }, 'healthy', []],
    [{ hunger: 40, cleanliness: 40, health: 50 }, 'happy', []],
    [{ cleanliness: 39 }, 'dirty', ['dirty']],
    [{ hunger: 39, cleanliness: 39 }, 'hungry', ['hungry', 'dirty']],
    [{ hunger: 39, cleanliness: 39, health: 49 }, 'sick', ['sick', 'hungry', 'dirty']],
  ])('%o shows %s, with the problems %o', (stats, petState, problems) => {
    expect(getPetState(stateWith(stats))).toEqual({ petState, problems });
  });
});

it('never changes the state it is given', () => {
  const state = stateWith({ hunger: 30, cleanliness: 10 });
  const before = structuredClone(state);
  applyWeeklyDrop(state);
  checkHealth(state);
  getPetState(state);
  expect(state).toEqual(before);
});

// Whole games, played through the real update rules, to check the table in docs/member3-pet-rules.md, section 6.
describe('how care plays out', () => {
  // TODO: placeholder, until Member 2's shop has the items.
  const ITEMS = { food: ['hunger', 10], soap: ['cleanliness', 8], toy: ['happiness', 7] };
  const NORMAL_CARE = ['food', 'soap', 'toy'];

  const newState = (stats) => ({ ...stateWith(stats), step: 'care', month: 1, money: {}, loans: [], investments: [], goals: [] });
  const apply = (state, effects) => planEffects(state, effects).state;

  function playWeek(state, items) {
    const bought = apply(state, items.map((item) => ({ target: ITEMS[item][0], change: ITEMS[item][1], reason: `Bought ${item}` })));
    const dropped = apply(bought, applyWeeklyDrop(bought));
    return apply(dropped, checkHealth(dropped));
  }

  // `shop` gets the week number, from 1, and returns what to buy. Returns the state at the end of each month.
  function playMonths(months, shop) {
    let state = newState(STARTING_STATS);
    const ends = [];
    for (let week = 1; week <= months * 4; week += 1) {
      state = playWeek(state, shop(week));
      if (week % 4 === 0) ends.push(state);
    }
    return ends;
  }

  const shownEachMonth = (ends) => ends.map((state) => getPetState(state).petState);

  it('normal care keeps the pet happy, at full health', () => {
    const ends = playMonths(12, () => NORMAL_CARE);
    expect(new Set(shownEachMonth(ends))).toEqual(new Set(['happy']));
    expect(ends.at(-1).stats).toEqual({ hunger: 80, cleanliness: 80, happiness: 80, health: 100 });
  });

  it('skipping everything makes the pet hungry in month 2 and sick in month 4', () => {
    expect(shownEachMonth(playMonths(4, () => []))).toEqual(['healthy', 'hungry', 'hungry', 'sick']);
  });

  it('caring only every second week makes the pet hungry in month 3 and sick in month 5', () => {
    const shown = shownEachMonth(playMonths(5, (week) => (week % 2 === 0 ? NORMAL_CARE : [])));
    expect([shown.indexOf('hungry') + 1, shown.indexOf('sick') + 1]).toEqual([3, 5]);
  });

  it('buying only wants does not work', () => {
    const ends = playMonths(4, () => ['toy']);
    expect(shownEachMonth(ends)).toEqual(['happy', 'hungry', 'hungry', 'sick']);
    expect(ends.slice(0, 3).map((state) => state.stats.happiness)).toEqual([80, 45, 5]);
  });

  it('can always recover, from any stats, within 17 weeks of basic care', () => {
    const levels = [0, 25, 50, 75, 100];
    const stuck = [];
    for (const hunger of levels) for (const cleanliness of levels) for (const happiness of levels) for (const health of levels) {
      const catchUp = [
        ...Array(Math.max(0, Math.ceil((40 - hunger) / 10))).fill('food'),
        ...Array(Math.max(0, Math.ceil((40 - cleanliness) / 8))).fill('soap'),
      ];
      let state = newState({ hunger, cleanliness, happiness, health });
      for (let week = 1; week <= 17; week += 1) state = playWeek(state, ['food', 'soap', ...(week === 1 ? catchUp : [])]);
      if (getPetState(state).problems.length > 0) stuck.push({ hunger, cleanliness, happiness, health });
    }
    expect(stuck).toEqual([]);
  });
});
