'use client'

import { useCallback, useEffect } from 'react'

import type {
  PresenceAwareness,
  RemotePointer as RoomPointer,
} from '@rblocks/core/internal/editor/presence/pointer-presence.js'

import {
  anchorPointer,
  placePointer,
} from '@rblocks/core/internal/editor/presence/pointer-anchor.js'
import { useRemotePointers } from '@rblocks/core/internal/editor/presence/use-remote-pointers.js'
import { EDITING_ROOT_DOC } from '@rblocks/core/sync/awareness'
import { useStore } from 'zustand'

import type { RemotePointer } from '#protocol'

import { useFrameChannel, useNativeCapability } from '#bridge'
import {
  type CanvasValue,
  followFramePointer,
  followMoves,
  followPointer,
  iframeOf,
  useCanvas,
  useFrameLayoutChanges,
  useFrameMoves,
} from '#canvas'
import { useRoomAwareness } from '#presence/room-awareness.js'
import { type SharedPointer, sharedPointer } from '#presence/shared-pointer.js'
import { useRichtext } from '#richtext'
import { useSelection } from '#selection'

const rounded = (value: number) => Math.round(value * 100) / 100

/** The room's pointers in world coordinates; one the canvas has no place for is left out. */
function worldPointers(
  canvas: CanvasValue,
  pointers: readonly RoomPointer[],
): RemotePointer[] {
  return pointers.flatMap(({ clientId, name, color, ...anchor }) => {
    const point = placePointer(canvas.surface, anchor)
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

function ShareLocalPointer({
  awareness,
  docId,
}: {
  awareness: PresenceAwareness
  docId: string
}) {
  const canvas = useCanvas()
  const selection = useSelection()
  const editedFrame = useStore(
    useRichtext(),
    (state) => state.target?.frameId ?? null,
  )
  useEffect(() => {
    const root = canvas.rootRef.current
    if (!root) return
    const share = sharedPointer(awareness, ({ x, y }) =>
      selection.getState().pointerInside
        ? anchorPointer(canvas.surface, x, y, docId)
        : null,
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
  }, [awareness, canvas, docId, selection, editedFrame])
  return null
}

function ReportRemotePointers({ awareness }: { awareness: PresenceAwareness }) {
  const canvas = useCanvas()
  const pointers = useRemotePointers(awareness, EDITING_ROOT_DOC)
  const invalidate = useFrameChannel('presence.pointers', () => ({
    pointers: worldPointers(canvas, pointers),
  }))
  useEffect(invalidate, [invalidate, pointers])
  useFrameMoves(invalidate)
  useFrameLayoutChanges(useCallback(() => invalidate(), [invalidate]))
  return null
}

/**
 * The pointers of the open room, inside `NativeCanvas`: shares the native
 * user's mouse or pen over the canvas with the other users, as the web editor
 * shares its own, to a native that announced `presence`, and reports theirs as
 * `presence.pointers` to one that announced `pointers`.
 */
export function PointerPresence({ docId }: { docId: string }) {
  const awareness = useRoomAwareness()
  const shares = useNativeCapability('presence')
  const reports = useNativeCapability('pointers')
  if (!awareness) return null
  return (
    <>
      {shares && <ShareLocalPointer awareness={awareness} docId={docId} />}
      {reports && <ReportRemotePointers awareness={awareness} />}
    </>
  )
}
