import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EVENTS } from '../src/data/events.js';
import { getChoiceOptions, resolveChoice } from '../src/events/choices.js';
import { loadGameState } from '../src/game/state.js';
import { applyEffects } from '../src/game/update.js';
import { addGame, createTestDatabase } from './helpers.js';

// A seed event with ids on its choices, like a row loaded from the database.
const eventNamed = (title) => {
  const index = EVENTS.findIndex((event) => event.title === title);
  const event = structuredClone(EVENTS[index]);
  event.choices.forEach((choice, i) => { choice.id = index * 10 + i + 1; });
  return event;
};
const vet = eventNamed('Your tiger is sick');
const [PAY, BORROW, WAIT] = vet.choices.map((choice) => choice.id);

// Just the parts of the game state these rules read.
const stateWith = (money = {}, loans = []) => ({
  money: { unallocated: 0, needs: 0, wants: 0, savings: 0, ...money },
  loans,
});
const optionFor = (options, id) => options.find((option) => option.id === id);

describe('getChoiceOptions', () => {
  it('greys out paying from savings when savings are short, and says why', () => {
    const options = getChoiceOptions(stateWith({ savings: 5000 }), vet);
    expect(optionFor(options, PAY)).toEqual({
      id: PAY, position: 1, label: 'Pay the vet from savings', free: false,
      available: false, unavailableReason: 'You need RM80 in Savings for this. You have RM50.',
    });
  });

  it('allows paying from savings when savings cover the whole cost', () => {
    expect(optionFor(getChoiceOptions(stateWith({ savings: 8000 }), vet), PAY).available).toBe(true);
  });

  it('offers the loan with what it will cost, even with no money', () => {
    expect(optionFor(getChoiceOptions(stateWith(), vet), BORROW)).toMatchObject({
      available: true, note: 'RM88 to repay over 3 months',
    });
  });

  it('greys out the loan when repayments would pass the limit, with Member 3\'s reason', () => {
    const bigLoan = { id: 1, status: 'active', amountOwedSen: 88000, monthlyRepaymentSen: 29333 };
    const option = optionFor(getChoiceOptions(stateWith({}, [bigLoan]), vet), BORROW);
    expect(option.available).toBe(false);
    expect(option.unavailableReason).toMatch(/^You would repay .* a month\. The limit is RM300/);
  });

  it('ignores paid loans when checking the limit', () => {
    const paidLoan = { id: 1, status: 'paid', amountOwedSen: 0, monthlyRepaymentSen: 29333 };
    expect(optionFor(getChoiceOptions(stateWith({}, [paidLoan]), vet), BORROW).available).toBe(true);
  });

  it('always offers the free choice, and marks it', () => {
    expect(optionFor(getChoiceOptions(stateWith(), vet), WAIT)).toEqual({
      id: WAIT, position: 3, label: 'Wait and care at home', free: true, available: true,
    });
  });

  it('checks Wants and Needs costs too', () => {
    const flowerpot = eventNamed("The neighbour's flowerpot");
    expect(getChoiceOptions(stateWith({ wants: 1000 }), flowerpot)[0].unavailableReason)
      .toBe('You need RM40 in Wants for this. You have RM10.');
    const book = eventNamed('Course book needed');
    expect(getChoiceOptions(stateWith({ needs: 1500 }), book)[1].unavailableReason)
      .toBe('You need RM20 in Needs for this. You have RM15.');
  });

  it('offers every bonus choice, even with no money', () => {
    const options = getChoiceOptions(stateWith(), eventNamed('Birthday money'));
    expect(options.every((option) => option.available && option.free)).toBe(true);
  });

  it('gives every seed event at least one available choice with no money at all', () => {
    for (const title of EVENTS.map((event) => event.title)) {
      const options = getChoiceOptions(stateWith(), eventNamed(title));
      expect(options.some((option) => option.available), title).toBe(true);
    }
  });

  it('lists the choices in position order', () => {
    const shuffled = { ...vet, choices: [...vet.choices].reverse() };
    expect(getChoiceOptions(stateWith(), shuffled).map((option) => option.position)).toEqual([1, 2, 3]);
  });
});

describe('resolveChoice', () => {
  it('returns the stored effects and the choice', () => {
    const { choice, effects } = resolveChoice(stateWith({ savings: 10000 }), vet, PAY);
    expect(choice.lesson).toBe('An emergency fund turns a scary surprise into a small bump.');
    expect(effects).toEqual([
      { target: 'savings', change: -8000, reason: 'Paid the vet from savings' },
      { target: 'health', change: -10, reason: 'Treated early' },
    ]);
  });

  it("turns the stored loan into Member 3's full take_loan action, first in the list", () => {
    const { effects } = resolveChoice(stateWith(), vet, BORROW);
    expect(effects[0]).toEqual({
      action: 'take_loan',
      details: { amountBorrowedSen: 8000, amountOwedSen: 8800, monthlyRepaymentSen: 2933 },
      reason: 'Borrowed for the vet',
    });
    expect(effects[1]).toEqual({ target: 'needs', change: -8000, reason: 'Paid the vet with the loan' });
  });

  it('accepts the choice id as text, as it arrives in a request', () => {
    expect(resolveChoice(stateWith(), vet, String(WAIT)).choice.id).toBe(WAIT);
  });

  it('refuses a choice the player cannot afford, with the reason', () => {
    expect(() => resolveChoice(stateWith({ savings: 5000 }), vet, PAY)).toThrow(
      expect.objectContaining({ status: 409, message: 'You need RM80 in Savings for this. You have RM50.' }),
    );
  });

  it('refuses a choice from another event', () => {
    expect(() => resolveChoice(stateWith(), vet, 999)).toThrow(
      expect.objectContaining({ status: 400, message: 'That choice is not part of this event.' }),
    );
  });

  it('does not change the stored event', () => {
    const before = structuredClone(vet);
    resolveChoice(stateWith(), vet, BORROW);
    expect(vet).toEqual(before);
  });
});

describe('with the real update function', () => {
  let database;
  beforeAll(async () => { database = await createTestDatabase(); });
  afterAll(() => database.close());

  async function choose(event, choiceId, values = {}) {
    const { game } = await addGame(database.db, { currentStep: 'event', ...values });
    return database.db.transaction(async (tx) => {
      const state = await loadGameState(tx, game.id);
      const { effects } = resolveChoice(state, event, choiceId);
      return applyEffects(tx, game.id, effects, { type: 'event' });
    });
  }

  it('borrows for the vet: one loan owing RM88, and Needs back where it was', async () => {
    const { state, moneyChanges } = await choose(vet, BORROW);
    expect(state.loans).toHaveLength(1);
    expect(state.loans[0]).toMatchObject({ amountOwedSen: 8800, status: 'active' });
    expect(state.money.needs).toBe(0);
    expect(state.stats.health).toBe(80);
    expect(moneyChanges.map((change) => change.reason)).toContain('Paid the vet with the loan');
  });

  it('pays the vet from savings', async () => {
    const { state } = await choose(vet, PAY, { savingsSen: 10000 });
    expect(state.money.savings).toBe(2000);
  });

  it('puts bonus money into unallocated', async () => {
    const birthday = eventNamed('Birthday money');
    const { state } = await choose(birthday, birthday.choices[0].id);
    expect(state.money.unallocated).toBe(10000);
  });
});
