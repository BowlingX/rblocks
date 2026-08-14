export const FRACTION_PRECISION = 1e4

/** Quantises a 0..1 fraction onto a fixed grid, so equal geometry compares exactly. */
export function roundFraction(value: number) {
  const clamped = Math.max(0, Math.min(1, value))
  return Math.round(clamped * FRACTION_PRECISION) / FRACTION_PRECISION
}
