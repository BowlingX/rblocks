import {
  type PointerAwarenessWriter,
  POINTER_PUBLISH_INTERVAL_MS,
  publishPointer,
} from '@rblocks/core/internal/editor/presence/pointer-presence.js'
import { EDITING_ROOT_DOC } from '@rblocks/core/sync/awareness'
import { throttle } from 'es-toolkit'

import type { Point } from '#protocol'

const rounded = (value: number) => Math.round(value * 10) / 10

/**
 * Shares the local pointer with the room as the web editor does: where `place`
 * puts its client point on the web editor's canvas, at most once per publish
 * interval. `place` answers null while the canvas has no frame to place it in,
 * which withdraws the pointer.
 */
export function sharedPointer(
  awareness: PointerAwarenessWriter,
  place: (client: Point) => Point | null,
) {
  let resting: Point | null = null
  let shared = false
  const publish = (point: Point | null) => {
    if (!point && !shared) return
    shared = point !== null
    publishPointer(
      awareness,
      point && {
        x: rounded(point.x),
        y: rounded(point.y),
        doc: EDITING_ROOT_DOC,
      },
    )
  }
  const send = throttle(() => {
    if (resting) publish(place(resting))
  }, POINTER_PUBLISH_INTERVAL_MS)
  const drop = () => {
    resting = null
    send.cancel()
  }
  return {
    /** The pointer is at `client`. */
    move(client: Point) {
      resting = client
      send()
    },
    /** The canvas moved under the resting pointer. */
    moved() {
      if (resting) send()
    },
    /** The pointer moves unseen, as during native's drags: what is shared stays until it moves again. */
    forget: drop,
    /** The pointer left the canvas. */
    withdraw() {
      drop()
      publish(null)
    },
  }
}

export type SharedPointer = ReturnType<typeof sharedPointer>
