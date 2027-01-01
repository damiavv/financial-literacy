import { describe, expect, it } from 'vitest';
import { FUNDS } from '../src/config/finance.js';
import { formatPercentChange, formatRm } from '../src/finance/format.js';
import { getGoalProgress, getGoalRange, validateGoal } from '../src/finance/goals.js';
import { buyInvestment, sellInvestment, updateInvestments } from '../src/finance/investments.js';
import { canTakeLoan, getRepaymentDue, repayLoans, takeLoan } from '../src/finance/loans.js';
import { canAffordFromSavings, payFromSavings } from '../src/finance/savings.js';

// These tests use the placeholder salary of RM1,000.
const rm = (amount) => Math.round(amount * 100);

const stateWith = ({ savings = 0, ...values } = {}) => ({
  month: 1,
  step: 'budget',
  money: { unallocated: 0, needs: 0, wants: 0, savings },
  loans: [],
  investments: [],
  goals: [],
  ...values,
});
const loan = (values) => ({ id: 1, amountOwedSen: rm(88), monthlyRepaymentSen: 2933, reason: 'Borrowed for the vet', status: 'active', ...values });
const holding = (values) => ({
  id: 1, optionKey: 'growth', amountInvestedSen: rm(100), currentValueSen: rm(100), monthStarted: 1, status: 'active', ...values,
});
const refusal = (run) => {
  try { run(); } catch (error) { return [error.status, error.message]; }
  return 'not refused';
};

it('formats money and percentages for the player', () => {
  expect([0, 8000, 2933, 123450, 100000].map(formatRm)).toEqual(['RM0', 'RM80', 'RM29.33', 'RM1,234.50', 'RM1,000']);
  expect([50, 0, -1000].map(formatPercentChange)).toEqual(['+0.5%', '0%', '\u221210%']);
});

describe('paying from savings', () => {
  it('needs savings to cover the whole cost', () => {
    expect(canAffordFromSavings(stateWith({ savings: rm(80) }), rm(80))).toBe(true);
    expect(canAffordFromSavings(stateWith({ savings: rm(80) - 1 }), rm(80))).toBe(false);
  });

  it('returns the effect, or says how much is missing', () => {
    expect(payFromSavings(stateWith({ savings: rm(80) }), rm(80), 'Paid the vet')).toEqual({ target: 'savings', change: -rm(80), reason: 'Paid the vet' });
    expect(refusal(() => payFromSavings(stateWith({ savings: rm(50) }), rm(80), 'Paid the vet')))
      .toEqual([409, 'You need RM80 in Savings for this. You have RM50.']);
  });
});

describe('loans', () => {
  it('adds the 10% fee and splits it into 3 monthly parts', () => {
    expect(takeLoan(stateWith(), rm(80), 'Borrowed for the vet')).toEqual({
      action: 'take_loan',
      details: { amountBorrowedSen: rm(80), amountOwedSen: rm(88), monthlyRepaymentSen: 2933 },
      reason: 'Borrowed for the vet',
    });
  });

  it('allows repayments of up to 30% of the salary', () => {
    expect(canTakeLoan(stateWith(), rm(818.18))).toEqual({ allowed: true, reason: null });
    expect(canTakeLoan(stateWith(), rm(818.19))).toEqual({ allowed: false, reason: expect.stringContaining('The limit is RM300') });
    expect(refusal(() => takeLoan(stateWith(), rm(900), 'Too much'))[0]).toBe(409);
  });

  it('counts every active loan towards the limit, but not paid ones', () => {
    const big = { amountOwedSen: rm(840), monthlyRepaymentSen: rm(280) };
    expect(canTakeLoan(stateWith({ loans: [loan(big)] }), rm(80)).allowed).toBe(false);
    expect(canTakeLoan(stateWith({ loans: [loan(big)] }), rm(50)).allowed).toBe(true);
    expect(canTakeLoan(stateWith({ loans: [loan({ ...big, amountOwedSen: 0, status: 'paid' })] }), rm(80)).allowed).toBe(true);
  });

  it.each([rm(80), rm(818.18), rm(250), 1234, 9999])('a loan of %i sen is repaid in exactly 3 parts, with the rest in the last', (amount) => {
    const { details } = takeLoan(stateWith(), amount, 'Borrowed');
    const parts = [];
    let owed = details.amountOwedSen;
    while (owed > 0) {
      const part = getRepaymentDue(stateWith({ loans: [loan({ ...details, amountOwedSen: owed })] })).totalSen;
      parts.push(part);
      owed -= part;
    }
    expect(parts.slice(0, 2)).toEqual([details.monthlyRepaymentSen, details.monthlyRepaymentSen]);
    expect(parts).toHaveLength(3);
    expect(parts[2] - parts[0]).toBeLessThan(3);
  });

  it('repays each active loan, with its reason', () => {
    const loans = [loan(), loan({ id: 2, amountOwedSen: 2934 }), loan({ id: 3, amountOwedSen: 0, status: 'paid' })];
    const state = stateWith({ loans });
    expect(getRepaymentDue(state).totalSen).toBe(2933 + 2934);
    expect(repayLoans(state)).toEqual([
      { action: 'repay_loan', details: { loanId: 1, amountSen: 2933 }, reason: 'Loan repayment (Borrowed for the vet)' },
      { action: 'repay_loan', details: { loanId: 2, amountSen: 2934 }, reason: 'Loan repayment (Borrowed for the vet)' },
    ]);
    expect(repayLoans(stateWith())).toEqual([]);
  });
});

describe('the funds', () => {
  it.each([['steady', 40], ['balanced', 100], ['growth', 190]])('%s has chances of 100%% in total and the average in the rules', (key, average) => {
    const { outcomes } = FUNDS[key];
    expect(outcomes.reduce((total, { chance }) => total + chance, 0)).toBe(100);
    expect(outcomes.reduce((total, { chance, change }) => total + chance * change, 0) / 100).toBe(average);
  });
});

describe('buying an investment', () => {
  it('returns the effect from RM10', () => {
    expect(buyInvestment(stateWith(), 'steady', rm(10)))
      .toEqual({ action: 'buy_investment', details: { optionKey: 'steady', amountSen: rm(10) }, reason: 'Invested in Steady Fund' });
  });

  it.each([
    ['less than RM10', 'steady', rm(10) - 1, 400],
    ['part of a sen', 'steady', 1000.5, 400],
    ['text as the amount', 'steady', '5000', 400],
    ['no fund', undefined, rm(50), 400],
    ['an unknown fund', 'bitcoin', rm(50), 400],
    ['a built-in object name', 'constructor', rm(50), 400],
  ])('refuses %s', (name, key, amount, status) => {
    expect(refusal(() => buyInvestment(stateWith(), key, amount))[0]).toBe(status);
  });

  it('is only for the budget step', () => {
    expect(refusal(() => buyInvestment(stateWith({ step: 'care' }), 'steady', rm(50)))[0]).toBe(409);
  });
});

describe('selling an investment', () => {
  it('is locked until month 4 when bought in month 1', () => {
    const investments = [holding({ currentValueSen: rm(112) })];
    expect(refusal(() => sellInvestment(stateWith({ month: 3, investments }), 1)))
      .toEqual([409, 'This investment is locked. You can sell it from month 4.']);
    expect(sellInvestment(stateWith({ month: 4, investments }), 1))
      .toEqual({ action: 'sell_investment', details: { investmentId: 1 }, reason: 'Sold Growth Fund: you put in RM100 and got back RM112' });
  });

  it.each([
    ['already sold', { investments: [holding({ status: 'sold' })] }, 409],
    ['not in this game', { investments: [holding({ id: 2 })] }, 404],
    ['outside the budget step', { step: 'result', investments: [holding()] }, 409],
  ])('refuses one that is %s', (name, values, status) => {
    expect(refusal(() => sellInvestment(stateWith({ month: 9, ...values }), 1))[0]).toBe(status);
  });
});

describe('the monthly investment update', () => {
  const update = (random, values) => updateInvestments(stateWith({ investments: [holding(values)] }), () => random)[0];

  it.each([
    [0, rm(90), 'Growth Fund had a bad month: \u221210%'],
    [0.2999, rm(90), 'Growth Fund had a bad month: \u221210%'],
    [0.3, rm(102), 'Growth Fund had a good month: +2%'],
    [0.6499, rm(102), 'Growth Fund had a good month: +2%'],
    [0.6501, rm(112), 'Growth Fund had a good month: +12%'],
    [0.999999, rm(112), 'Growth Fund had a good month: +12%'],
  ])('a roll of %d gives %i sen', (random, newValueSen, reason) => {
    expect(update(random)).toEqual({ action: 'update_investment_value', details: { investmentId: 1, newValueSen }, reason });
  });

  it('rounds to whole sen, and says when nothing changed', () => {
    expect(update(0, { optionKey: 'steady', currentValueSen: 1111 }).details.newValueSen).toBe(1117);
    expect(update(0.9, { optionKey: 'steady' })).toMatchObject({ details: { newValueSen: rm(100) }, reason: 'Steady Fund stayed the same this month' });
  });

  it('gives each active holding its own outcome, and skips sold ones', () => {
    const rolls = [0, 0.9];
    const investments = [holding(), holding({ id: 2, status: 'sold' }), holding({ id: 3 })];
    const effects = updateInvestments(stateWith({ investments }), () => rolls.shift());
    expect(effects.map(({ details }) => [details.investmentId, details.newValueSen])).toEqual([[1, rm(90)], [3, rm(112)]]);
  });
});

describe('the savings goal', () => {
  const reached = { targetSen: rm(2000), monthReached: 5 };
  const unreached = { targetSen: rm(3000), monthReached: null };

  it.each([
    ['a first goal', {}, rm(1000), rm(3000)],
    ['a first goal with some savings', { savings: rm(900) }, rm(1233.34), rm(3000)],
    ['the last savings that still fit a first goal', { savings: rm(2666.66) }, rm(3000), rm(3000)],
    ['a first goal with more savings than that', { savings: rm(2666.67) }, rm(3666.67), rm(5666.67)],
    ['a later goal', { savings: rm(500), goals: [reached] }, rm(3000), rm(5000)],
    ['a later goal with savings above the last one', { savings: rm(2600), goals: [reached] }, rm(3600), rm(5600)],
    ['changing a later goal', { savings: rm(2900), goals: [reached, unreached] }, rm(3900), rm(5900)],
  ])('has the right range for %s', (name, values, minSen, maxSen) => {
    const state = stateWith(values);
    expect(getGoalRange(state)).toEqual({ minSen, maxSen });
    expect([minSen - 1, minSen, maxSen, maxSen + 1].map((target) => validateGoal(state, target).allowed)).toEqual([false, true, true, false]);
  });

  it('explains a refusal', () => {
    expect(validateGoal(stateWith(), rm(5000)).reason).toBe('Choose a goal from RM1,000 to RM3,000.');
    expect(validateGoal(stateWith({ savings: rm(2700) }), rm(3000)).reason).toBe('Choose a goal from RM3,700 to RM5,700.');
    for (const bad of [undefined, null, '200000', 150000.5, NaN]) expect(validateGoal(stateWith(), bad).allowed).toBe(false);
    expect(validateGoal(stateWith({ step: 'care' }), rm(2000)).allowed).toBe(false);
  });

  it('shows progress towards the current goal, or the last one reached', () => {
    expect(getGoalProgress(stateWith({ savings: rm(600) }))).toBeNull();
    expect(getGoalProgress(stateWith({ savings: rm(2999.99), goals: [reached, unreached] })))
      .toEqual({ target: rm(3000), saved: rm(2999.99), percent: 99, reached: false, monthReached: null });
    expect(getGoalProgress(stateWith({ savings: rm(1000), goals: [reached] })))
      .toEqual({ target: rm(2000), saved: rm(1000), percent: 50, reached: true, monthReached: 5 });
  });
});
