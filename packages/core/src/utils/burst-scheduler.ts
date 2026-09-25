/**
 * Runs `fn` once per burst of `schedule()` calls: after `quietMs` without a new
 * call, and at the latest `maxWaitMs` after the first call of the burst.
 */
export function createBurstScheduler(
  fn: () => void,
  { quietMs, maxWaitMs }: { quietMs: number; maxWaitMs: number },
) {
  let timer: ReturnType<typeof setTimeout> | null = null
  let firstAt = 0

  const run = () => {
    timer = null
    fn()
  }

  const schedule = () => {
    const now = Date.now()
    if (timer === null) firstAt = now
    else clearTimeout(timer)
    timer = setTimeout(run, now - firstAt >= maxWaitMs ? 0 : quietMs)
  }

  const cancel = () => {
    if (timer !== null) clearTimeout(timer)
    timer = null
  }

  return { schedule, cancel }
}
