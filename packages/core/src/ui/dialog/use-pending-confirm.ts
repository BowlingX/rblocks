'use client'

import { useMemo } from 'react'

import { useDialogSubject } from './use-dialog-subject.js'

/** Holds the item a confirm dialog is asking about; `open` follows it and the item outlives the close animation. */
export function usePendingConfirm<T>() {
  const dialog = useDialogSubject<T>()
  const { subject, open, show, close, onOpenChangeComplete } = dialog
  return useMemo(
    () => ({
      pending: subject,
      request: show,
      clear: close,
      open,
      onOpenChangeComplete,
    }),
    [subject, show, close, open, onOpenChangeComplete],
  )
}
