'use client'

import { useEffect } from 'react'

import type {
  PresenceAwareness,
  RemotePointer as RoomPointer,
} from '@rblocks/core/internal/editor/presence/pointer-presence.js'

import { useRemotePointers } from '@rblocks/core/internal/editor/presence/use-remote-pointers.js'
import { EDITING_ROOT_DOC } from '@rblocks/core/sync/awareness'
import { useStore } from 'zustand'

import type { Point, RemotePointer } from '#protocol'

import { useFrameChannel, useNativeCapability } from '#bridge'
import {
  type CanvasValue,
  followFramePointer,
  followMoves,
  followPointer,
  frameLayouts,
  iframeOf,
  useCanvas,
  whenChanged,
  worldPointOf,
} from '#canvas'
import { useRoomAwareness } from '#presence/room-awareness.js'
import { type SharedPointer, sharedPointer } from '#presence/shared-pointer.js'
import { carriedPoint, webFrames } from '#presence/web-canvas.js'
import { useRichtext } from '#richtext'
import { useSelection } from '#selection'

const rounded = (value: number) => Math.round(value * 100) / 100

/** A point in the page's client coordinates on the web editor's canvas. */
function webPointOf(canvas: CanvasValue, client: Point) {
  const frames = frameLayouts(canvas)
  return carriedPoint(worldPointOf(canvas, client), frames, webFrames(frames))
}

/** The room's pointers in world coordinates; one over a frame the canvas has not placed is left out. */
function worldPointers(
  canvas: CanvasValue,
  pointers: readonly RoomPointer[],
): RemotePointer[] {
  if (pointers.length === 0) return []
  const frames = frameLayouts(canvas)
  const web = webFrames(frames)
  return pointers.flatMap(({ clientId, name, color, x, y }) => {
    const point = carriedPoint({ x, y }, web, frames)
    if (!point) return []
    const world = { x: rounded(point.x), y: rounded(point.y) }
    return [{ clientId, name, color, point: world }]
  })
}

function followLeaving(share: SharedPointer) {
  const controller = new AbortController()
  const { signal } = controller
  window.addEventListener('blur', share.withdraw, { signal })
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.visibilityState === 'hidden') share.withdraw()
    },
    { signal },
  )
  return () => controller.abort()
}

function sharePointerInside(share: SharedPointer, inside: boolean) {
  if (inside) share.moved()
  else share.withdraw()
}

function ShareLocalPointer({ awareness }: { awareness: PresenceAwareness }) {
  const canvas = useCanvas()
  const selection = useSelection()
  const editedFrame = useStore(
    useRichtext(),
    (state) => state.target?.frameId ?? null,
  )
  useEffect(() => {
    const root = canvas.rootRef.current
    if (!root) return
    const share = sharedPointer(awareness, (client) =>
      selection.getState().pointerInside ? webPointOf(canvas, client) : null,
    )
    const stops = [
      followPointer(root, (point) =>
        point ? share.move(point) : share.withdraw(),
      ),
      followMoves(canvas.store, share.moved),
      followFramePointer(
        editedFrame ? iframeOf(canvas, editedFrame) : null,
        share.move,
      ),
      followLeaving(share),
      selection.subscribe((state, previous) => {
        if (state.pointerInside !== previous.pointerInside)
          sharePointerInside(share, state.pointerInside)
        else if (previous.hoverEnabled && !state.hoverEnabled) share.forget()
      }),
    ]
    return () => {
      for (const stop of stops) stop()
      share.withdraw()
    }
  }, [awareness, canvas, selection, editedFrame])
  return null
}

function ReportRemotePointers({ awareness }: { awareness: PresenceAwareness }) {
  const canvas = useCanvas()
  const pointers = useRemotePointers(awareness, EDITING_ROOT_DOC)
  const invalidate = useFrameChannel('presence.pointers', () => ({
    pointers: worldPointers(canvas, pointers),
  }))
  useEffect(invalidate, [invalidate, pointers])
  useEffect(
    () => whenChanged(canvas.store, (state) => state.origins, invalidate),
    [canvas.store, invalidate],
  )
  return null
}

/**
 * The pointers of the open room, inside `NativeCanvas`: shares the native
 * user's mouse or pen over the canvas with the other users, as the web editor
 * shares its own, to a native that announced `presence`, and reports theirs as
 * `presence.pointers` to one that announced `pointers`. Both carry a point
 * from the web editor's canvas to the world through the frame it is over.
 */
export function PointerPresence() {
  const awareness = useRoomAwareness()
  const shares = useNativeCapability('presence')
  const reports = useNativeCapability('pointers')
  if (!awareness) return null
  return (
    <>
      {shares && <ShareLocalPointer awareness={awareness} />}
      {reports && <ReportRemotePointers awareness={awareness} />}
    </>
  )
}
