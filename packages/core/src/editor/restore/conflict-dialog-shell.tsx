'use client'

import { type ReactNode, useCallback } from 'react'

import { Dialog } from '#ui/dialog'

interface ConflictDialogShellProps {
  open: boolean
  ariaLabel: string
  onCancel: () => void
  children: ReactNode
}

export function ConflictDialogShell({
  open,
  ariaLabel,
  onCancel,
  children,
}: ConflictDialogShellProps) {
  const onOpenChange = useCallback(
    (next: boolean) => {
      if (!next) onCancel()
    },
    [onCancel],
  )

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Window size="sm" variant="bare" aria-label={ariaLabel}>
        {children}
      </Dialog.Window>
    </Dialog.Root>
  )
}
