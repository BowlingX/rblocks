'use client'

import { useEffect, useMemo, useRef } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { DragUndoSession } from '@rblocks/core/internal/editor/canvas-controls/drag-undo-session.js'

import { commitFramesWrite } from '@rblocks/core/internal/editor/canvas-controls/commit-canvas-write.js'
import {
  snapKnobValue,
  stepKnobValue,
} from '@rblocks/core/internal/editor/overlays/selection-overlay/knob-geometry.js'

import type { MessageHandlers } from '#transport'

import { useBridge, useEditHandlers } from '#bridge'
import { useCanvas } from '#canvas'
import { editAsOne } from '#commands'
import { type NativeMessages } from '#protocol'

import { knobBindingOf } from './node-knobs.js'

type Doc = PageDocument<SchemaRegistry>

/**
 * Moves the selected component's spacing knobs for native: a drag between knob.begin and knob.end is one undo step,
 * each knob.step its own. Writes reach the frames' layout before the next paint, so the overlay measures them at once.
 */
export function useNodeKnobs(doc: Doc) {
  const canvas = useCanvas()
  const { readOnly } = useBridge().configure
  const drag = useRef<DragUndoSession | null>(null)
  const handlers = useMemo<MessageHandlers<NativeMessages>>(() => {
    const commit = (write: () => void) =>
      commitFramesWrite(
        canvas.frames.map(({ id }) => id),
        write,
      )
    const end = (cancel: boolean) => {
      const session = drag.current
      drag.current = null
      if (!session) return
      if (cancel) commit(() => session.cancel())
      else session.end()
    }
    return {
      'knob.begin': ({ nodeId, key }) => {
        const knob = knobBindingOf(doc, nodeId, key)
        if (!knob) return { ran: false }
        end(false)
        drag.current = knob.beginDragSession()
        return { ran: true }
      },
      'knob.set': ({ nodeId, key, value }) => {
        const knob = knobBindingOf(doc, nodeId, key)
        if (knob && drag.current)
          commit(() => knob.write(snapKnobValue(value, knob)))
      },
      'knob.step': ({ nodeId, key, steps }) => {
        const knob = knobBindingOf(doc, nodeId, key)
        if (!knob || steps === 0) return
        const value = stepKnobValue(knob.read(), steps > 0 ? 1 : -1, {
          ...knob,
          multiplier: Math.abs(steps),
        })
        commit(() => editAsOne(doc, () => knob.write(value)))
      },
      'knob.end': ({ cancel }) => end(cancel),
    }
  }, [doc, canvas])
  useEffect(
    () => () => {
      drag.current?.end()
      drag.current = null
    },
    [doc, readOnly],
  )
  useEditHandlers(handlers)
}
