'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { ImageTransform } from './image-transform.js'

import { useRafValue } from './use-raf-value.js'

export interface DragSessionArgs {
  value: ImageTransform
  onValueChange?: (value: ImageTransform) => void
  onValueCommit?: (value: ImageTransform) => void
}

/**
 * Drag bookkeeping shared by every handle: the in-flight state, frame-batched
 * writes, Escape-to-cancel, and the commit boundary.
 *
 * `cancel` and `commit` keep a stable identity across frames — a drag rewrites
 * `value` up to 60 times a second, and anything derived from these ends up on
 * ten overlay elements plus the toolbar.
 */
export function useDragSession<TState extends { startValue: ImageTransform }>({
  value,
  onValueChange,
  onValueCommit,
}: DragSessionArgs) {
  const [drag, setDrag] = useState<TState | null>(null)
  const { pending, schedule, flush, discard, clear } =
    useRafValue<ImageTransform>(onValueChange)
  const latest = useRef({ value, onValueChange, onValueCommit })
  useEffect(() => {
    latest.current = { value, onValueChange, onValueCommit }
  })

  const cancel = useCallback(
    (state: TState) => {
      discard()
      latest.current.onValueChange?.(state.startValue)
      setDrag(null)
    },
    [discard],
  )

  const commit = useCallback(() => {
    latest.current.onValueCommit?.(flush() ?? latest.current.value)
    clear()
    setDrag(null)
  }, [clear, flush])

  useEffect(() => {
    if (!drag) return
    const controller = new AbortController()
    window.addEventListener(
      'keydown',
      (event: globalThis.KeyboardEvent) => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        cancel(drag)
      },
      { capture: true, signal: controller.signal },
    )
    return () => controller.abort()
  }, [cancel, drag])

  return { drag, setDrag, pending, schedule, commit }
}
