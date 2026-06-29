'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

interface UsePublishPopoverArgs {
  latestFailedId: string | undefined
  submittedPublishId: string | null
  clearError: () => void
}

export function usePublishPopover({
  latestFailedId,
  submittedPublishId,
  clearError,
}: UsePublishPopoverArgs) {
  const [open, setOpen] = useState(false)

  const surfacedFailureRef = useRef<string | null>(null)
  useEffect(() => {
    if (!latestFailedId || latestFailedId !== submittedPublishId) return
    if (surfacedFailureRef.current === latestFailedId) return
    surfacedFailureRef.current = latestFailedId
    setOpen(true)
  }, [latestFailedId, submittedPublishId])

  const onOpenChange = useCallback(
    (next: boolean) => {
      if (next) clearError()
      setOpen(next)
    },
    [clearError],
  )

  const close = useCallback(() => setOpen(false), [])

  return { open, onOpenChange, close }
}
