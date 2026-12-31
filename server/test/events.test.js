import { describe, expect, it } from 'vitest';
import { EVENTS } from '../src/data/events.js';
import { isFreeChoice, validateEvent } from '../src/events/validate.js';

// A valid event to break in each test.
const validEvent = () => structuredClone(EVENTS[0]);
const messages = (event) => validateEvent(event).map((problem) => problem.message);

describe('the 20 seed events', () => {
  it('has 20 events, 5 of each kind', () => {
    expect(EVENTS).toHaveLength(20);
    const counts = {};
    for (const event of EVENTS) counts[event.category] = (counts[event.category] ?? 0) + 1;
    expect(counts).toEqual({ pet_emergency: 5, player_expense: 5, temptation: 5, bonus: 5 });
  });

  it('has a different title for every event', () => {
    expect(new Set(EVENTS.map((event) => event.title)).size).toBe(20);
  });

  it.each(EVENTS.map((event) => [event.title, event]))('"%s" passes validateEvent', (_title, event) => {
    expect(validateEvent(event)).toEqual([]);
  });

  it('gives bonus money only to unallocated', () => {
    for (const event of EVENTS.filter((e) => e.category === 'bonus')) {
      for (const choice of event.choices) {
        for (const effect of choice.effects) {
          if (['needs', 'wants', 'savings'].includes(effect.target)) expect(effect.change).toBeLessThan(0);
        }
      }
    }
  });

  it('uses the vet sizes from docs/member3-pet-rules.md', () => {
    const [pay, borrow, wait] = EVENTS[0].choices;
    expect(pay.effects).toContainEqual(expect.objectContaining({ target: 'savings', change: -8000 }));
    expect(pay.effects).toContainEqual(expect.objectContaining({ target: 'health', change: -10 }));
    expect(borrow.effects[0]).toMatchObject({ action: 'take_loan', amount_sen: 8000 });
    expect(wait.effects).toEqual([expect.objectContaining({ target: 'health', change: -55 })]);
  });
});

describe('isFreeChoice', () => {
  it('is free with no effects, stat changes or bonuses', () => {
    expect(isFreeChoice({ effects: [] })).toBe(true);
    expect(isFreeChoice({ effects: [{ target: 'health', change: -55, reason: 'x' }] })).toBe(true);
    expect(isFreeChoice({ effects: [{ target: 'unallocated', change: 10000, reason: 'x' }] })).toBe(true);
  });

  it('is not free when it costs money or takes a loan', () => {
    expect(isFreeChoice({ effects: [{ target: 'savings', change: -8000, reason: 'x' }] })).toBe(false);
    expect(isFreeChoice({ effects: [{ action: 'take_loan', amount_sen: 8000, reason: 'x' }] })).toBe(false);
  });
});

describe('validateEvent rejects', () => {
  it('an event with no free choice', () => {
    const event = validEvent();
    event.choices[2].effects = [{ target: 'wants', change: -1000, reason: 'A small cost' }];
    expect(messages(event)).toContain('At least one choice must be free: no money taken and no loan.');
  });

  it('an event with two choices', () => {
    const event = validEvent();
    event.choices.pop();
    expect(messages(event)).toEqual(['An event must have exactly three choices.']);
  });

  it('repeated positions', () => {
    const event = validEvent();
    event.choices[1].position = 1;
    expect(messages(event)).toContain('The choices must be in positions 1, 2 and 3, once each.');
  });

  it('missing or too-long text', () => {
    const event = validEvent();
    event.title = '   ';
    event.description = 'x'.repeat(301);
    event.choices[0].lesson = '';
    const fields = validateEvent(event).map((problem) => problem.field);
    expect(fields).toEqual(expect.arrayContaining(['title', 'description', 'choices[0].lesson']));
  });

  it('an unknown category', () => {
    const event = validEvent();
    event.category = 'lottery';
    expect(validateEvent(event).map((problem) => problem.field)).toContain('category');
  });

  it('an unknown target, a missing reason and a change of 0', () => {
    const event = validEvent();
    event.choices[0].effects = [
      { target: 'debt', change: 100, reason: 'x' },
      { target: 'health', change: 5 },
      { target: 'happiness', change: 0, reason: 'x' },
    ];
    expect(messages(event)).toEqual([
      'Effect 1: unknown target "debt".',
      'Effect 2 needs a reason of 1-120 characters.',
      'Effect 3: the change must be a whole number other than 0.',
    ]);
  });

  it('parts of a sen and changes outside the limits', () => {
    const event = validEvent();
    event.choices[0].effects = [
      { target: 'savings', change: -80.5, reason: 'x' },
      { target: 'savings', change: -100001, reason: 'x' },
      { target: 'health', change: -61, reason: 'x' },
    ];
    expect(messages(event)).toHaveLength(3);
  });

  it('taking unallocated money', () => {
    const event = validEvent();
    event.choices[0].effects = [{ target: 'unallocated', change: -1000, reason: 'x' }];
    expect(messages(event)).toContain('Effect 1: unallocated money can only go up (a bonus).');
  });

  it('a record action other than take_loan', () => {
    const event = validEvent();
    event.choices[0].effects = [{ action: 'repay_loan', reason: 'x' }];
    expect(messages(event)).toContain('Effect 1: the only action an event can use is take_loan.');
  });

  it('a loan listed after its cost', () => {
    const event = validEvent();
    event.choices[1].effects = [
      { target: 'needs', change: -8000, reason: 'Paid the vet' },
      { action: 'take_loan', amount_sen: 8000, reason: 'Borrowed for the vet' },
    ];
    expect(messages(event)).toContain('A loan must be followed by a Needs cost of the same amount.');
  });

  it('a loan whose cost does not match', () => {
    const event = validEvent();
    event.choices[1].effects[1].change = -5000;
    expect(messages(event)).toContain('A loan must be followed by a Needs cost of the same amount.');
  });

  it('a loan choice that also takes savings', () => {
    const event = validEvent();
    event.choices[1].effects.push({ target: 'savings', change: -1000, reason: 'x' });
    expect(messages(event)).toContain('A loan choice cannot also take money from Wants or Savings.');
  });

  it('two loans in one choice', () => {
    const event = validEvent();
    event.choices[1].effects.unshift({ action: 'take_loan', amount_sen: 100, reason: 'x' });
    expect(messages(event)).toContain('A choice can take only one loan.');
  });

  it('nothing at all', () => {
    expect(validateEvent(undefined).length).toBeGreaterThan(0);
    expect(validateEvent({}).length).toBeGreaterThan(0);
  });
});

describe('validateEvent accepts', () => {
  it('admin text that looks like HTML, unchanged (React shows it as text)', () => {
    const event = validEvent();
    event.title = '<script>alert(1)</script>';
    expect(validateEvent(event)).toEqual([]);
    expect(event.title).toBe('<script>alert(1)</script>');
  });
});
