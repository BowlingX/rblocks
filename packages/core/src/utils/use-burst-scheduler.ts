import { useEffect, useState } from 'react'

import { noop } from 'es-toolkit'

import { createBurstScheduler } from './burst-scheduler.js'

function createHandledScheduler(timing: {
  quietMs: number
  maxWaitMs: number
}) {
  let handle: () => void = noop
  return {
    ...createBurstScheduler(() => handle(), timing),
    handleWith(next: () => void) {
      handle = next
    },
  }
}

/** Calls the latest `onBurst` once per burst of `schedule()` calls; unmounting drops a pending call. */
export function useBurstScheduler(
  onBurst: () => void,
  timing: { quietMs: number; maxWaitMs: number },
) {
  const [burst] = useState(() => createHandledScheduler(timing))
  useEffect(() => burst.handleWith(onBurst), [burst, onBurst])
  useEffect(() => burst.cancel, [burst])
  return burst.schedule
}
