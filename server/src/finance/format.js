// Basis points, for the reasons the player reads: 50 -> "+0.5%"; -1000 -> "−10%"
export function formatPercentChange(basisPoints) {
  const sign = basisPoints > 0 ? '+' : basisPoints < 0 ? '\u2212' : '';
  return `${sign}${Math.abs(basisPoints) / 100}%`;
}
