// The server sends whole sen (RM80 = 8000). The client only formats it.
const MINUS = '\u2212';

/** 123450 -> "RM1,234.50"; 8000 -> "RM80"; -8000 -> "−RM80" */
export function formatMoney(sen) {
  const abs = Math.abs(sen);
  const digits = abs % 100 === 0 ? 0 : 2;
  const text = (abs / 100).toLocaleString('en-MY', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${sen < 0 ? MINUS : ''}RM${text}`;
}

/** Always shows a sign, for changes: 8000 -> "+RM80" */
export function formatMoneyChange(sen) {
  return sen > 0 ? `+${formatMoney(sen)}` : formatMoney(sen);
}

/** 30 -> "+30"; -5 -> "−5" */
export function formatPoints(points) {
  if (points > 0) return `+${points}`;
  return points < 0 ? `${MINUS}${Math.abs(points)}` : '0';
}

/** Short money for chart axes, one style from RM1,000 up: 1250000 -> "RM12.5K" */
export function formatMoneyShort(sen) {
  if (Math.abs(sen) < 100_000) return formatMoney(Math.round(sen / 100) * 100);
  const k = Math.round(Math.abs(sen) / 1_000) / 100;
  return `${sen < 0 ? MINUS : ''}RM${k}K`;
}
