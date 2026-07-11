export function createFetchScheduler(flush: (nodeIds: Set<string>) => void) {
  let pending = new Set<string>()
  let timer: ReturnType<typeof setTimeout> | null = null
  let debounceMs = 0

  function onTimer() {
    timer = null
    if (pending.size === 0) return
    const nodeIds = pending
    pending = new Set()
    flush(nodeIds)
  }

  function schedule(nodeId: string) {
    pending.add(nodeId)
    if (debounceMs > 0 && timer) {
      clearTimeout(timer)
      timer = null
    }
    if (!timer) {
      timer = setTimeout(onTimer, debounceMs)
    }
  }

  function setDebounce(ms: number) {
    debounceMs = ms
  }

  function reset() {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    pending.clear()
  }

  return { schedule, setDebounce, reset }
}

export type FetchScheduler = ReturnType<typeof createFetchScheduler>
