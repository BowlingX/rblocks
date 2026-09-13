'use client'

import { useCallback, useState } from 'react'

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
  const [surfacedFailureId, setSurfacedFailureId] = useState<string | null>(
    null,
  )

  if (
    latestFailedId === submittedPublishId &&
    surfacedFailureId !== latestFailedId
  ) {
    setSurfacedFailureId(latestFailedId)
    setOpen(true)
  }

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
