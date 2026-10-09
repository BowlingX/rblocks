'use client'

import {
  type FocusEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
} from 'react'

import type { SyntheticInputControlRenderProps } from './synthetic-input-control.js'

interface UseFieldFocusOptions {
  field: Pick<SyntheticInputControlRenderProps, 'onFocus' | 'onBlur'>
  triggerRef: RefObject<HTMLElement | null>
  positionerRef: RefObject<HTMLElement | null>
  open: boolean
  onFocus?: () => void
  onBlur?: () => void
}

/**
 * Report focus to the surrounding `Field` as one unit spanning the trigger
 * wrapper and the portaled popup.
 */
export function useFieldFocus({
  field,
  triggerRef,
  positionerRef,
  open,
  onFocus,
  onBlur,
}: UseFieldFocusOptions) {
  const { onFocus: reportFocus, onBlur: reportBlur } = field
  const focusSessionRef = useRef<AbortController | null>(null)

  const isInside = useCallback(
    (target: EventTarget | null) =>
      target instanceof Node &&
      Boolean(
        triggerRef.current?.contains(target) ||
        positionerRef.current?.contains(target),
      ),
    [triggerRef, positionerRef],
  )

  const endFocus = useCallback(() => {
    if (!focusSessionRef.current) return
    focusSessionRef.current.abort()
    focusSessionRef.current = null
    reportBlur()
    onBlur?.()
  }, [reportBlur, onBlur])

  const handleFocus = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      const doc = event.currentTarget.ownerDocument
      if (focusSessionRef.current || !isInside(doc.activeElement)) return
      reportFocus()
      onFocus?.()
      const session = new AbortController()
      focusSessionRef.current = session
      doc.addEventListener(
        'focusin',
        (focusEvent) => {
          if (!isInside(focusEvent.target)) endFocus()
        },
        { signal: session.signal },
      )
    },
    [isInside, reportFocus, onFocus, endFocus],
  )

  const handleBlur = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      if (isInside(event.relatedTarget)) return
      if (event.relatedTarget === null && open) return
      endFocus()
    },
    [isInside, open, endFocus],
  )

  useEffect(
    () => () => {
      focusSessionRef.current?.abort()
      focusSessionRef.current = null
    },
    [],
  )

  return { handleFocus, handleBlur }
}
