'use client'

import {
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import type { DragUndoSession } from '#editor/canvas-controls/drag-undo-session.js'
import type { SpacingKnobBinding } from '#editor/canvas-controls/types.js'

import { commitCanvasWrite } from '#editor/canvas-controls/commit-canvas-write.js'
import { useEditorStoreApi } from '#editor/editor-store-context.jsx'
import { type EditorStoreApi } from '#editor/store.js'
import { getScale } from '#editor/utils.js'
import {
  ARROW_DIRECTION,
  SHIFT_MULTIPLIER,
} from '#ui/image-editor/pixel-range-step.js'
import { capturePointer } from '#utils/capture-pointer.js'
import { useFrameQueue } from '#utils/use-frame-queue.js'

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

function clientPoint(event: PointerEvent) {
  return { x: event.clientX, y: event.clientY }
}

function useKnobDragWrites(
  knobRef: RefObject<SpacingKnobBinding>,
  iframeId: string,
) {
  const [pendingValue, setPendingValue] = useState<number | null>(null)
  const lastWrittenRef = useRef<number | null>(null)

  const commit = useCallback(
    (value: number | null) => {
      if (value === null || value === lastWrittenRef.current) return
      lastWrittenRef.current = value
      commitCanvasWrite(iframeId, () => {
        setPendingValue(value)
        knobRef.current.write(value)
      })
    },
    [iframeId, knobRef],
  )
  const { take, schedule } = useFrameQueue(commit)

  const start = useCallback((startValue: number) => {
    lastWrittenRef.current = startValue
    setPendingValue(startValue)
  }, [])

  const finish = useCallback(
    (session: DragUndoSession, cancel: boolean) => {
      if (cancel) {
        take()
        commitCanvasWrite(iframeId, () => session.cancel())
      } else {
        commit(take())
        session.end()
      }
      setPendingValue(null)
    },
    [take, commit, iframeId],
  )

  const teardown = useCallback(
    (session: DragUndoSession) => {
      // Teardown may run mid-commit, so the pending value is written without
      // the flushSync pipeline; the ResizeObserver re-measures next frame.
      const value = take()
      if (value !== null && value !== lastWrittenRef.current) {
        knobRef.current.write(value)
      }
      session.end()
    },
    [take, knobRef],
  )

  return { pendingValue, start, schedule, finish, teardown }
}

function useKnobDragSession(
  knobRef: RefObject<SpacingKnobBinding>,
  iframeId: string,
  onActiveChange: (key: string | null) => void,
) {
  const store = useEditorStoreApi()
  const [drag, setDrag] = useState<KnobDragState | null>(null)
  const { pendingValue, start, schedule, finish, teardown } = useKnobDragWrites(
    knobRef,
    iframeId,
  )

  const finishDrag = useCallback(
    (session: DragUndoSession, cancel = false) => {
      finish(session, cancel)
      setDrag(null)
      onActiveChange(null)
    },
    [finish, onActiveChange],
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
      teardown(drag.session)
    }
  }, [drag, finishDrag, teardown])

  const begin = useCallback(
    (event: PointerEvent) => {
      const knob = knobRef.current
      const next = {
        pointerId: event.pointerId,
        startClient: clientPoint(event),
        startValue: knob.read(),
        scale: readCanvasScale(store),
        session: knob.beginDragSession(),
      }
      setDrag(next)
      start(next.startValue)
      onActiveChange(knob.key)
    },
    [knobRef, store, start, onActiveChange],
  )

  return { drag, pendingValue, begin, schedule, finishDrag }
}

function useKnobArrowKeys(
  knob: SpacingKnobBinding,
  iframeId: string,
  disabled: boolean,
) {
  return useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const direction = ARROW_DIRECTION[event.key]
      if (disabled || direction === undefined) return
      event.preventDefault()
      const next = stepKnobValue(knob.read(), direction, {
        ...knob,
        multiplier: event.shiftKey ? SHIFT_MULTIPLIER : 1,
      })
      commitCanvasWrite(iframeId, () => knob.write(next))
    },
    [disabled, knob, iframeId],
  )
}

export function useKnobDrag(args: {
  knob: SpacingKnobBinding
  liveValue: number
  iframeId: string
  onActiveChange: (key: string | null) => void
}) {
  const { knob, liveValue, iframeId, onActiveChange } = args
  const knobRef = useRef(knob)

  useEffect(() => {
    knobRef.current = knob
  }, [knob])

  const { drag, pendingValue, begin, schedule, finishDrag } =
    useKnobDragSession(knobRef, iframeId, onActiveChange)

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 || drag) return
      capturePointer(event)
      begin(event)
    },
    [drag, begin],
  )

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!drag || event.pointerId !== drag.pointerId) return
      schedule(
        knobValueFromPointer({ ...knob, ...drag, client: clientPoint(event) }),
      )
    },
    [drag, knob, schedule],
  )

  const onPointerEnd = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!drag || event.pointerId !== drag.pointerId) return
      finishDrag(drag.session)
    },
    [drag, finishDrag],
  )

  const isDragging = drag !== null
  const onKeyDown = useKnobArrowKeys(knob, iframeId, isDragging)

  return {
    value: pendingValue ?? liveValue,
    isDragging,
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
