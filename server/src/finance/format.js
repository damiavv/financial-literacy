// For the reasons and messages the player reads. Everything else stays in whole sen.

// 123450 -> "RM1,234.50"; 8000 -> "RM80"
export function formatRm(sen) {
  const digits = sen % 100 === 0 ? 0 : 2;
  return `RM${(sen / 100).toLocaleString('en-MY', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

// Basis points: 50 -> "+0.5%"; -1000 -> "−10%"
export function formatPercentChange(basisPoints) {
  const sign = basisPoints > 0 ? '+' : basisPoints < 0 ? '\u2212' : '';
  return `${sign}${Math.abs(basisPoints) / 100}%`;
}
