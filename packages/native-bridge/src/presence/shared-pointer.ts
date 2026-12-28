import type { PointerAnchor } from '@rblocks/core/internal/editor/presence/pointer-anchor.js'

import {
  type PointerAwarenessWriter,
  POINTER_PUBLISH_INTERVAL_MS,
  publishPointer,
} from '@rblocks/core/internal/editor/presence/pointer-presence.js'
import { EDITING_ROOT_DOC } from '@rblocks/core/sync/awareness'
import { throttle } from 'es-toolkit'

import type { Point } from '#protocol'

/**
 * Shares the local pointer with the room as the web editor does: where `anchor`
 * puts its client point on the page, at most once per publish interval.
 * `anchor` answers null while the pointer has no place there, which withdraws
 * it.
 */
export function sharedPointer(
  awareness: PointerAwarenessWriter,
  anchor: (client: Point) => PointerAnchor | null,
) {
  let resting: Point | null = null
  let shared = false
  const publish = (pointer: PointerAnchor | null) => {
    if (!pointer && !shared) return
    shared = pointer !== null
    publishPointer(awareness, pointer && { ...pointer, doc: EDITING_ROOT_DOC })
  }
  const send = throttle(() => {
    if (resting) publish(anchor(resting))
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
