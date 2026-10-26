'use client'

import { useCallback, useMemo, useRef, useState } from 'react'

export interface DialogSubject<T> {
  /** The item the dialog is about; kept until the close transition finished. */
  subject: T | null
  open: boolean
  show: (item: T) => void
  close: () => void
  /** Closes; `after` runs once the close transition finished, so a dialog it opens nests correctly. */
  closeThen: (after: () => void) => void
  onOpenChange: (open: boolean) => void
  onOpenChangeComplete: (open: boolean) => void
  /** False after `closeThen`: the closing popup leaves focus to the dialog that follows instead of returning it. */
  finalFocus: boolean
}

/**
 * State for a dialog about one item: `open` flips at once, while the item
 * stays until Base UI reports the close transition finished, so the popup
 * keeps its content while animating out.
 */
export function useDialogSubject<T>(): DialogSubject<T> {
  const [subject, setSubject] = useState<T | null>(null)
  const [mode, setMode] = useState<'closed' | 'open' | 'handoff'>('closed')
  const openRef = useRef(false)
  const afterCloseRef = useRef<(() => void) | null>(null)

  const show = useCallback((item: T) => {
    openRef.current = true
    afterCloseRef.current = null
    setSubject(item)
    setMode('open')
  }, [])
  const closeThen = useCallback((after: () => void) => {
    openRef.current = false
    afterCloseRef.current = after
    setMode('handoff')
  }, [])
  const close = useCallback(() => {
    openRef.current = false
    afterCloseRef.current = null
    setMode('closed')
  }, [])
  const onOpenChange = useCallback(
    (next: boolean) => {
      if (!next) close()
    },
    [close],
  )
  const onOpenChangeComplete = useCallback((next: boolean) => {
    if (next || openRef.current) return
    setSubject(null)
    const after = afterCloseRef.current
    afterCloseRef.current = null
    after?.()
  }, [])

  return useMemo(
    () => ({
      subject,
      open: mode === 'open',
      show,
      close,
      closeThen,
      onOpenChange,
      onOpenChangeComplete,
      finalFocus: mode !== 'handoff',
    }),
    [subject, mode, show, close, closeThen, onOpenChange, onOpenChangeComplete],
  )
}
