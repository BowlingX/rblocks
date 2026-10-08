import { useState } from 'react'

/** Whether `settled` has ever been true. */
export function useSettledOnce(settled: boolean) {
  const [once, setOnce] = useState(settled)
  if (settled && !once) setOnce(true)
  return settled || once
}
