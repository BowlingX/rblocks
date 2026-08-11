import { clamp } from '#ui/canvas'

import type {
  VirtualParticipant,
  VirtualPoint,
} from '../virtual-participant.js'

import { POINTER_PUBLISH_INTERVAL_MS } from '../../presence/pointer-presence.js'
import { type EditorStoreApi } from '../../store.js'
import { getCanvasPointTransform, getNodeScreenPosition } from '../../utils.js'
import { nextFrame } from './timing.js'

const MIN_TWEEN_MS = 250
const MAX_TWEEN_MS = 900
const TWEEN_SPEED_PX_PER_MS = 1.2
const ENTRY_OFFSET: VirtualPoint = { x: 260, y: 200 }

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
}

export function pointerPathPoint(
  from: VirtualPoint,
  to: VirtualPoint,
  t: number,
): VirtualPoint {
  const eased = easeInOutCubic(clamp(t, 0, 1))
  return {
    x: from.x + (to.x - from.x) * eased,
    y: from.y + (to.y - from.y) * eased,
  }
}

export function tweenDurationMs(from: VirtualPoint, to: VirtualPoint): number {
  const distance = Math.hypot(to.x - from.x, to.y - from.y)
  return clamp(distance / TWEEN_SPEED_PX_PER_MS, MIN_TWEEN_MS, MAX_TWEEN_MS)
}

export function contentPointForNode(
  store: EditorStoreApi,
  nodeId: string,
): VirtualPoint | null {
  const { transformedElementRef, iframes } = store.getState()
  const content = transformedElementRef?.current
  if (!content) return null
  for (const { iframeRef } of iframes.values()) {
    const iframe = iframeRef.current
    if (!iframe) continue
    const screen = getNodeScreenPosition(content, iframe, nodeId)
    if (!screen) continue
    return getCanvasPointTransform(transformedElementRef).toLocal(
      screen.x,
      screen.y,
    )
  }
  return null
}

export async function movePointer(
  context: {
    participant: VirtualParticipant
    signal: AbortSignal
    reducedMotion: boolean
  },
  target: VirtualPoint,
  durationMs?: number,
): Promise<void> {
  const { participant, signal, reducedMotion } = context
  if (reducedMotion) {
    participant.pointer.publish(target)
    return
  }

  const from = participant.pointer.last() ?? {
    x: target.x + ENTRY_OFFSET.x,
    y: target.y + ENTRY_OFFSET.y,
  }
  const duration = durationMs ?? tweenDurationMs(from, target)
  const start = await nextFrame(signal)
  let lastPublish = 0
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop
    const now = await nextFrame(signal)
    const t = Math.min(1, (now - start) / duration)
    if (t >= 1 || now - lastPublish >= POINTER_PUBLISH_INTERVAL_MS) {
      participant.pointer.publish(pointerPathPoint(from, target, t))
      lastPublish = now
    }
    if (t >= 1) return
  }
}
