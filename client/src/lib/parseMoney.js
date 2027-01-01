/** What the player typed, in whole sen: "12.50" -> 1250, "" -> 0. Returns null if it isn't an amount. */
export function parseMoney(text) {
  const value = text.trim().replace(/^RM\s*/i, '').replaceAll(',', '');
  if (value === '') return 0;
  const match = /^(\d{1,9})(?:\.(\d{0,2}))?$/.exec(value);
  return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : null;
}
