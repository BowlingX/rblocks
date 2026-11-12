import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { DragUndoSession } from '@rblocks/core/internal/editor/canvas-controls/drag-undo-session.js'

import {
  snapKnobValue,
  stepKnobValue,
} from '@rblocks/core/internal/editor/overlays/selection-overlay/knob-geometry.js'

import { editAsOne } from '#commands'

import { knobBindingOf } from './node-knobs.js'

type Doc = PageDocument<SchemaRegistry>

type KnobRef = { nodeId: string; key: string }

interface KnobDrag extends KnobRef {
  readonly session: DragUndoSession
  written: number
}

/** The one knob drag on `doc` and the steps between drags; `commit` runs each write. */
export function knobDrags(doc: Doc, commit: (write: () => void) => void) {
  let drag: KnobDrag | null = null
  const end = (cancel: boolean) => {
    const current = drag
    drag = null
    if (!current) return
    if (cancel) commit(() => current.session.cancel())
    else current.session.end()
  }
  return {
    begin({ nodeId, key }: KnobRef) {
      end(false)
      const knob = knobBindingOf(doc, nodeId, key)
      if (!knob) return
      const session = knob.beginDragSession()
      drag = { nodeId, key, session, written: knob.read() }
    },
    set({ nodeId, key, value }: KnobRef & { value: number }) {
      const knob = knobBindingOf(doc, nodeId, key)
      if (!knob || drag?.nodeId !== nodeId || drag.key !== key) return
      const snapped = snapKnobValue(value, knob)
      if (snapped === drag.written) return
      drag.written = snapped
      commit(() => knob.write(snapped))
    },
    step({ nodeId, key, steps }: KnobRef & { steps: number }) {
      const knob = knobBindingOf(doc, nodeId, key)
      if (!knob || drag || steps === 0) return
      const value = stepKnobValue(knob.read(), steps > 0 ? 1 : -1, {
        ...knob,
        multiplier: Math.abs(steps),
      })
      commit(() => editAsOne(doc, () => knob.write(value)))
    },
    end,
    leave(nodeIds: readonly string[]) {
      if (drag && !nodeIds.includes(drag.nodeId)) end(false)
    },
  }
}
