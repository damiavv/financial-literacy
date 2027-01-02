import { describe, expect, it } from 'vitest';
import { formatMoney, formatMoneyChange, formatMoneyShort, formatPoints } from '../lib/format.js';
import { makeRecords } from '../sample/server.js';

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
