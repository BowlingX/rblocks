'use client'

import { useCallback, useMemo, useRef, useState } from 'react'

export interface DialogSubject<T> {
  /** The item the dialog is about; kept until the close transition finished. */
  subject: T | null
  open: boolean
  show: (item: T) => void
  close: () => void
  onOpenChange: (open: boolean) => void
  onOpenChangeComplete: (open: boolean) => void
}

/**
 * State for a dialog about one item: `open` flips at once, while the item
 * stays until Base UI reports the close transition finished, so the popup
 * keeps its content while animating out.
 */
export function useDialogSubject<T>(): DialogSubject<T> {
  const [subject, setSubject] = useState<T | null>(null)
  const [open, setOpen] = useState(false)
  const openRef = useRef(false)

  const show = useCallback((item: T) => {
    openRef.current = true
    setSubject(item)
    setOpen(true)
  }, [])
  const close = useCallback(() => {
    openRef.current = false
    setOpen(false)
  }, [])
  const onOpenChange = useCallback(
    (next: boolean) => {
      if (!next) close()
    },
    [close],
  )
  const onOpenChangeComplete = useCallback((next: boolean) => {
    if (!next && !openRef.current) setSubject(null)
  }, [])

  return useMemo(
    () => ({ subject, open, show, close, onOpenChange, onOpenChangeComplete }),
    [subject, open, show, close, onOpenChange, onOpenChangeComplete],
  )
}
