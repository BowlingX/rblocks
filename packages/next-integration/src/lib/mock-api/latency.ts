import { setTimeout as sleep } from 'node:timers/promises'

/** Answers after `ms`, like a remote API would; aborts with `signal`. */
export async function respond<T>(value: T, ms: number, signal?: AbortSignal) {
  await sleep(ms, undefined, { signal })
  return value
}
