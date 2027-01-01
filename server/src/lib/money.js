/** 123450 -> "RM1,234.50"; 8000 -> "RM80". For messages the player reads. */
export function formatMoney(sen) {
  const digits = sen % 100 === 0 ? 0 : 2;
  return `RM${(sen / 100).toLocaleString('en-MY', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}
