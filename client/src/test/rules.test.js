import { describe, expect, it } from 'vitest';
import { formatMoney, formatMoneyChange, formatMoneyShort, formatPoints } from '../lib/format.js';
import { evaluatePlayer } from '../sample/evaluation.js';
import { buildReport } from '../sample/report.js';
import { makeRecords } from '../sample/server.js';

const SALARY = 200_000;
const months = (n, health, happiness) => Array.from({ length: n }, () => ({ health, happiness }));

describe('formatting', () => {
  it('shows sen as RM', () => {
    expect(formatMoney(8000)).toBe('RM80');
    expect(formatMoney(123450)).toBe('RM1,234.50');
    expect(formatMoney(-2933)).toBe('−RM29.33');
    expect(formatMoney(0)).toBe('RM0');
    expect(formatMoneyChange(8000)).toBe('+RM80');
    expect(formatMoneyShort(1_250_000)).toBe('RM12.5K');
    expect(formatMoneyShort(165_000)).toBe('RM1.65K');
    expect(formatMoneyShort(55_000)).toBe('RM550');
    expect(formatPoints(-5)).toBe('−5');
  });
});

describe('evaluatePlayer', () => {
  const best = { monthlySalary: SALARY, records: months(12, 100, 100), savings: SALARY, debt: 0, netWorthStart: 0, netWorthEnd: SALARY };

  it('gives full marks to a balanced player', () => {
    expect(evaluatePlayer(best)).toMatchObject({ score: 100, maxScore: 100, level: 'Thriving' });
  });

  it('does not let saving everything win (design rule 1)', () => {
    const hoarder = evaluatePlayer({ ...best, records: months(12, 0, 0), savings: SALARY * 12, netWorthEnd: SALARY * 12 });
    expect(hoarder.score).toBe(60);
    expect(hoarder.level).toBe('Growing');
  });

  it('does not let spending everything win', () => {
    expect(evaluatePlayer({ ...best, savings: 0, netWorthEnd: 0 }).score).toBe(60);
  });

  it('never goes below 0, even with heavy debt and losses', () => {
    const worst = evaluatePlayer({ ...best, records: months(12, 0, 0), savings: 0, debt: SALARY * 5, netWorthEnd: -SALARY * 5 });
    expect(worst.score).toBe(0);
    expect(worst.parts.every((p) => p.points === 0)).toBe(true);
  });

  it('gives a tip about the weakest part', () => {
    expect(evaluatePlayer({ ...best, savings: 0 }).tip).toMatch(/Savings each month/);
  });

  it('rejects missing months or salary', () => {
    expect(() => evaluatePlayer({ ...best, records: [] })).toThrow();
    expect(() => evaluatePlayer({ ...best, monthlySalary: 0 })).toThrow();
  });
});

describe('sample records', () => {
  const records = makeRecords(24, { goalTarget: 500_000 });

  it('accounts for all the money every month', () => {
    records.forEach((r, i) => {
      const available = r.salary + (records[i - 1]?.unallocated ?? 0) - r.repaymentPaid;
      expect(r.spentNeeds + r.spentWants + r.addedToSavings + r.invested).toBe(available);
      expect(r.addedToSavings).toBeGreaterThanOrEqual(0);
      expect(r.savingsBalance).toBeGreaterThanOrEqual(0);
      expect(r.debtOwed).toBeGreaterThanOrEqual(0);
    });
  });
});

describe('buildReport', () => {
  const input = { records: makeRecords(24), monthlySalary: SALARY, goal: null };

  it('covers only the last 12 months in a yearly report', () => {
    const report = buildReport('yearly', input);
    expect(report).toMatchObject({ year: 2, fromMonth: 13, toMonth: 24 });
    expect(report.totals.salary).toBe(SALARY * 12);
  });

  it('covers the whole game in a final report', () => {
    const report = buildReport('final', input);
    expect(report).toMatchObject({ year: null, fromMonth: 1, toMonth: 24, netWorthStart: 0 });
    expect(report.totals.salary).toBe(SALARY * 24);
  });

  it('counts money that is not budgeted yet', () => {
    const { closing } = buildReport('final', input);
    expect(closing.unallocated).toBeGreaterThan(0);
    expect(closing.netWorth).toBe(closing.savings + closing.investments + closing.unallocated - closing.debt);
  });

  it('refuses a yearly report in the middle of a year', () => {
    expect(() => buildReport('yearly', { ...input, records: makeRecords(5) })).toThrow();
  });
});
