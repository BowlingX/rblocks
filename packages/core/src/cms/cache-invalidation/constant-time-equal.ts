import { timingSafeEqual } from 'node:crypto'

/** Compares secrets without leaking where they diverge. */
export function constantTimeEqual(given: string, expected: string) {
  const givenBuf = Buffer.from(given)
  const expectedBuf = Buffer.from(expected)
  if (givenBuf.length !== expectedBuf.length) return false
  return timingSafeEqual(givenBuf, expectedBuf)
}
