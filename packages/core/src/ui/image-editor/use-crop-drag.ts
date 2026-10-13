'use client'

import {
  type PointerEvent,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react'

import { type Anchor, ANCHORS } from '#cms/assets/anchor.js'
import { capturePointer } from '#utils/capture-pointer.js'

import type { ImageTransform, NormPoint, NormRect } from './image-transform.js'

import {
  moveCropRect,
  moveFocalPoint,
  resizeCropRect,
} from './crop-geometry.js'
import {
  isQuarterTurn,
  normalizePoint,
  normalizeRect,
  pointDisplayToSource,
  rectDisplayToSource,
  rectSourceToDisplay,
  withDisplayCrop,
} from './image-transform.js'
import { useDragSession } from './use-drag-session.js'

const CROP_DRAG_KINDS = ['move', 'resize', 'focal'] as const

export type CropDragKind = (typeof CROP_DRAG_KINDS)[number]

function handlerKey(kind: CropDragKind, anchor: Anchor | null) {
  return `${kind}:${anchor ?? ''}`
}

export interface PointerHandlers {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void
  onPointerMove: (event: PointerEvent<HTMLElement>) => void
  onPointerUp: (event: PointerEvent<HTMLElement>) => void
  onPointerCancel: (event: PointerEvent<HTMLElement>) => void
}

interface DragState {
  pointerId: number
  kind: CropDragKind
  anchor: Anchor | null
  frame: DOMRect
  startPointer: NormPoint
  startValue: ImageTransform
  startDisplayRect: NormRect
  snap: NormPoint | null
}

export interface UseCropDragArgs {
  value: ImageTransform
  onValueChange?: (value: ImageTransform) => void
  onValueCommit?: (value: ImageTransform) => void
  /** Element whose box is the display-space frame; its rect is axis-aligned. */
  frameRef: RefObject<HTMLElement | null>
  ratio: number | null
  min: NormPoint
  snapPx: number
  disabled?: boolean
}

function pointerFraction(event: PointerEvent<Element>, frame: DOMRect) {
  return {
    x: (event.clientX - frame.left) / frame.width,
    y: (event.clientY - frame.top) / frame.height,
  }
}

function focalValue(drag: DragState, pointer: NormPoint) {
  const snap =
    drag.snap && isQuarterTurn(drag.startValue.rotate)
      ? { x: drag.snap.y, y: drag.snap.x }
      : drag.snap
  return {
    ...drag.startValue,
    focalPoint: normalizePoint(
      moveFocalPoint({
        point: pointDisplayToSource(pointer, drag.startValue),
        bounds: drag.startValue.crop,
        snap,
      }),
    ),
  }
}

function cropValue(
  drag: DragState,
  pointer: NormPoint,
  ratio: number | null,
  min: NormPoint,
) {
  const displayRect =
    drag.kind === 'move'
      ? moveCropRect({
          start: drag.startDisplayRect,
          delta: {
            x: pointer.x - drag.startPointer.x,
            y: pointer.y - drag.startPointer.y,
          },
          snap: drag.snap,
        })
      : resizeCropRect({
          start: drag.startDisplayRect,
          anchor: drag.anchor ?? 'se',
          pointer,
          ratio,
          min,
          snap: drag.snap,
        })

  return withDisplayCrop(
    drag.startValue,
    normalizeRect(rectDisplayToSource(displayRect, drag.startValue)),
  )
}

function nextValue(
  drag: DragState,
  pointer: NormPoint,
  ratio: number | null,
  min: NormPoint,
) {
  return drag.kind === 'focal'
    ? focalValue(drag, pointer)
    : cropValue(drag, pointer, ratio, min)
}

function isUsableFrame(frame: DOMRect | undefined): frame is DOMRect {
  return frame !== undefined && frame.width > 0 && frame.height > 0
}

function dragFrame(
  frameRef: RefObject<HTMLElement | null>,
  event: PointerEvent<HTMLElement>,
  blocked: boolean,
) {
  if (blocked || event.button !== 0) return null
  const frame = frameRef.current?.getBoundingClientRect()
  return isUsableFrame(frame) ? frame : null
}

function dragStateFrom(args: {
  event: PointerEvent<HTMLElement>
  frame: DOMRect
  kind: CropDragKind
  anchor: Anchor | null
  value: ImageTransform
  snapPx: number
}): DragState {
  const { event, frame, kind, anchor, value, snapPx } = args
  return {
    pointerId: event.pointerId,
    kind,
    anchor,
    frame,
    startPointer: pointerFraction(event, frame),
    startValue: value,
    startDisplayRect: rectSourceToDisplay(value.crop, value),
    snap: event.altKey
      ? null
      : { x: snapPx / frame.width, y: snapPx / frame.height },
  }
}

function activeDrag(drag: DragState | null, event: PointerEvent<HTMLElement>) {
  if (!drag || event.pointerId !== drag.pointerId) return null
  event.stopPropagation()
  return drag
}

function createHandlerLookup(
  start: (
    kind: CropDragKind,
    anchor: Anchor | null,
    event: PointerEvent<HTMLElement>,
  ) => void,
  onPointerMove: PointerHandlers['onPointerMove'],
  onPointerEnd: PointerHandlers['onPointerUp'],
) {
  const entryFor = (kind: CropDragKind, anchor: Anchor | null) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) =>
      start(kind, anchor, event),
    onPointerMove,
    onPointerUp: onPointerEnd,
    onPointerCancel: onPointerEnd,
  })
  const cache = new Map(
    CROP_DRAG_KINDS.flatMap((kind) =>
      [null, ...ANCHORS].map(
        (anchor) => [handlerKey(kind, anchor), entryFor(kind, anchor)] as const,
      ),
    ),
  )
  return (kind: CropDragKind, anchor: Anchor | null = null) =>
    cache.get(handlerKey(kind, anchor)) ?? entryFor(kind, anchor)
}

function useLatestSnapshot(
  { value, ratio, min, snapPx, disabled }: UseCropDragArgs,
  drag: DragState | null,
) {
  // A drag rewrites `value` every frame, so nothing derived from it may sit in
  // a dep array: the handlers land on ten overlay elements that would all
  // re-render, and the toolbar's memo would never hold.
  const latest = useRef({ value, ratio, min, snapPx, blocked: false, drag })
  useEffect(() => {
    latest.current = {
      value,
      ratio,
      min,
      snapPx,
      blocked: Boolean(disabled) || drag !== null,
      drag,
    }
  })
  return latest
}

export function useCropDrag(args: UseCropDragArgs) {
  const { frameRef } = args
  const { drag, setDrag, pending, schedule, commit } =
    useDragSession<DragState>(args)
  const latest = useLatestSnapshot(args, drag)

  const start = useCallback(
    (
      kind: CropDragKind,
      anchor: Anchor | null,
      event: PointerEvent<HTMLElement>,
    ) => {
      const frame = dragFrame(frameRef, event, latest.current.blocked)
      if (!frame) return
      capturePointer(event)
      setDrag(dragStateFrom({ event, frame, kind, anchor, ...latest.current }))
    },
    [frameRef, setDrag, latest],
  )

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const { drag: tracked, ratio, min } = latest.current
      const active = activeDrag(tracked, event)
      if (!active) return
      const live = event.altKey ? { ...active, snap: null } : active
      schedule(
        nextValue(live, pointerFraction(event, active.frame), ratio, min),
      )
    },
    [schedule, latest],
  )

  const onPointerEnd = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      if (activeDrag(latest.current.drag, event)) commit()
    },
    [commit, latest],
  )

  const handlers = useMemo(
    () => createHandlerLookup(start, onPointerMove, onPointerEnd),
    [onPointerEnd, onPointerMove, start],
  )

  return {
    value: pending ?? args.value,
    dragKind: drag?.kind ?? null,
    handlers,
  }
}
