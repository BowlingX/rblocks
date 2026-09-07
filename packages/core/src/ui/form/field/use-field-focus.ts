'use client'

import { type FocusEvent, type RefObject, useCallback } from 'react'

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

  const isInside = useCallback(
    (target: EventTarget | null) =>
      target instanceof Node &&
      Boolean(
        triggerRef.current?.contains(target) ||
        positionerRef.current?.contains(target),
      ),
    [triggerRef, positionerRef],
  )

  const handleFocus = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      if (isInside(event.relatedTarget)) return
      reportFocus()
      onFocus?.()
    },
    [isInside, reportFocus, onFocus],
  )

  const handleBlur = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      if (isInside(event.relatedTarget)) return
      if (event.relatedTarget === null && open) return
      reportBlur()
      onBlur?.()
    },
    [isInside, open, reportBlur, onBlur],
  )

  return { handleFocus, handleBlur }
}
