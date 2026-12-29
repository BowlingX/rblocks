/** The pause before retry number `retries`, counted from 0: doubles from a second up to half a minute. */
export const backoffMs = (retries: number) =>
  Math.min(30_000, 1000 * 2 ** Math.min(retries, 5))
