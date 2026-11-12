'use client'

import { useEffect, useMemo, useRef } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { DragUndoSession } from '@rblocks/core/internal/editor/canvas-controls/drag-undo-session.js'

import { nudgeLayout } from '@rblocks/core/internal/frame/iframe-observer.js'

import type { MessageHandlers } from '#transport'

import { useBridge, useEditHandlers } from '#bridge'
import { useCanvas } from '#canvas'
import { editAsOne } from '#commands'
import { type NativeMessages } from '#protocol'

import { knobBindingOf, knobValue } from './node-knobs.js'

type Doc = PageDocument<SchemaRegistry>

/** Moves the selected component's spacing knobs for native; a drag between knob.begin and knob.end is one undo step. */
export function useNodeKnobs(doc: Doc) {
  const canvas = useCanvas()
  const { readOnly } = useBridge().configure
  const drag = useRef<DragUndoSession | null>(null)
  const handlers = useMemo<MessageHandlers<NativeMessages>>(() => {
    const relayout = () => {
      for (const { id } of canvas.frames) nudgeLayout(id)
    }
    const end = (cancel: boolean) => {
      const session = drag.current
      drag.current = null
      if (!session) return
      if (cancel) session.cancel()
      else session.end()
      relayout()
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
        if (!knob) return
        const write = () => knob.write(knobValue(knob, value))
        if (drag.current) write()
        else editAsOne(doc, write)
        relayout()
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
