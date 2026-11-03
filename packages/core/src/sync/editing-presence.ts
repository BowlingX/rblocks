import type { EditingTarget } from './editing-awareness.js'

import {
  EDITING_FIELD,
  EDITING_ROOT_DOC,
  normalizeEditingTargets,
} from './editing-awareness.js'

export const HOLD_MS = 1_500

export interface EditingHold {
  extend: (targets: EditingTarget[]) => void
  settle: () => void
}

export interface EditingPresence {
  hold: (targets: EditingTarget[]) => EditingHold
  dispose: () => void
}

interface EditingAwarenessLike {
  setLocalStateField: (field: string, value: unknown) => void
}

/**
 * `HOLD_MS` keeps consecutive batches from transiting through null on the
 * wire; how long a marker stays visible is the renderer's decision alone.
 * `dispose` withdraws the claims still on the wire.
 */
export function createEditingPresence(
  awareness: EditingAwarenessLike | null | undefined,
  doc: string = EDITING_ROOT_DOC,
): EditingPresence {
  const claims = new Map<EditingHold, EditingTarget[]>()
  const timers = new Set<ReturnType<typeof setTimeout>>()
  let disposed = false
  let onWire = false

  function publish() {
    if (!awareness) return
    const union: EditingTarget[] = []
    for (const targets of claims.values()) union.push(...targets)
    const normalized = normalizeEditingTargets(union)
    onWire = normalized.length > 0
    awareness.setLocalStateField(
      EDITING_FIELD,
      onWire ? { doc, targets: normalized } : null,
    )
  }

  return {
    hold(targets) {
      let settled = false
      const hold: EditingHold = {
        extend(more) {
          if (!claims.has(hold)) return
          claims.set(hold, [...claims.get(hold)!, ...more])
          publish()
        },
        settle() {
          if (settled || !claims.has(hold)) return
          settled = true
          const timer = setTimeout(() => {
            timers.delete(timer)
            claims.delete(hold)
            publish()
          }, HOLD_MS)
          timer.unref?.()
          timers.add(timer)
        },
      }
      if (disposed) return hold
      claims.set(hold, targets)
      publish()
      return hold
    },
    dispose() {
      if (disposed) return
      disposed = true
      for (const timer of timers) clearTimeout(timer)
      timers.clear()
      claims.clear()
      if (onWire) publish()
    },
  }
}
