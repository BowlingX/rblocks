'use client'

import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import type { DragUndoSession } from '../../canvas-controls/drag-undo-session.js'
import type { SpacingKnobBinding } from '../../canvas-controls/types.js'

import { useEditorStoreApi } from '../../editor-store-context.js'
import { type EditorStoreApi } from '../../store.js'
import { getScale } from '../../utils.js'
import {
  knobValueFromPointer,
  type Point,
  stepKnobValue,
} from './knob-geometry.js'

interface KnobDragState {
  pointerId: number
  startClient: Point
  startValue: number
  scale: number
  session: DragUndoSession
}

function readCanvasScale(store: EditorStoreApi) {
  const ref = store.getState().transformedElementRef
  return ref?.current ? getScale(ref) : 1
}

export function useKnobDrag(args: {
  knob: SpacingKnobBinding
  liveValue: number
  onActiveChange: (key: string | null) => void
  onNudge: () => void
}) {
  const { knob, liveValue, onActiveChange, onNudge } = args
  const store = useEditorStoreApi()
  const [drag, setDrag] = useState<KnobDragState | null>(null)
  const [pendingValue, setPendingValue] = useState<number | null>(null)
  const knobRef = useRef(knob)
  const rafRef = useRef<number | null>(null)
  const pendingRef = useRef<number | null>(null)

  useEffect(() => {
    knobRef.current = knob
  }, [knob])

  const flushPendingWrite = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (pendingRef.current !== null) {
      const value = pendingRef.current
      pendingRef.current = null
      knobRef.current.write(value)
      onNudge()
    }
  }, [onNudge])

  const scheduleWrite = useCallback(
    (value: number) => {
      pendingRef.current = value
      rafRef.current ??= requestAnimationFrame(() => {
        rafRef.current = null
        if (pendingRef.current !== null) setPendingValue(pendingRef.current)
        flushPendingWrite()
      })
    },
    [flushPendingWrite],
  )

  const finishDrag = useCallback(
    (session: DragUndoSession, cancel = false) => {
      if (cancel) {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current)
          rafRef.current = null
        }
        pendingRef.current = null
        session.cancel()
        onNudge()
      } else {
        flushPendingWrite()
        session.end()
      }
      setDrag(null)
      setPendingValue(null)
      onActiveChange(null)
    },
    [flushPendingWrite, onActiveChange, onNudge],
  )

  useEffect(() => {
    if (!drag) return
    const controller = new AbortController()
    window.addEventListener(
      'keydown',
      (event: globalThis.KeyboardEvent) => {
        if (event.key === 'Escape') finishDrag(drag.session, true)
      },
      { signal: controller.signal },
    )
    return () => {
      controller.abort()
      flushPendingWrite()
      drag.session.end()
    }
  }, [drag, finishDrag, flushPendingWrite])

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 || drag) return
      event.preventDefault()
      event.stopPropagation()
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {}
      const startValue = knobRef.current.read()
      setDrag({
        pointerId: event.pointerId,
        startClient: { x: event.clientX, y: event.clientY },
        startValue,
        scale: readCanvasScale(store),
        session: knobRef.current.beginDragSession(),
      })
      setPendingValue(startValue)
      onActiveChange(knobRef.current.key)
    },
    [drag, onActiveChange, store],
  )

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!drag || event.pointerId !== drag.pointerId) return
      const value = knobValueFromPointer({
        side: knob.side,
        placement: knob.placement,
        startValue: drag.startValue,
        startClient: drag.startClient,
        client: { x: event.clientX, y: event.clientY },
        scale: drag.scale,
        min: knob.min,
        max: knob.max,
        step: knob.step,
      })
      scheduleWrite(value)
    },
    [drag, knob, scheduleWrite],
  )

  const onPointerEnd = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!drag || event.pointerId !== drag.pointerId) return
      finishDrag(drag.session)
    },
    [drag, finishDrag],
  )

  const onKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (drag) return
      const direction =
        event.key === 'ArrowUp' || event.key === 'ArrowRight'
          ? 1
          : event.key === 'ArrowDown' || event.key === 'ArrowLeft'
            ? -1
            : null
      if (direction === null) return
      event.preventDefault()
      const next = stepKnobValue(knobRef.current.read(), direction, {
        min: knob.min,
        max: knob.max,
        step: knob.step,
        multiplier: event.shiftKey ? 10 : 1,
      })
      knobRef.current.write(next)
      onNudge()
    },
    [drag, knob, onNudge],
  )

  return {
    value: pendingValue ?? liveValue,
    isDragging: drag !== null,
    dragScale: drag?.scale ?? 1,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onKeyDown,
    },
  }
}
