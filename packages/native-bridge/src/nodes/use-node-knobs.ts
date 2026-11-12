'use client'

import { useEffect, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { commitFramesWrite } from '@rblocks/core/internal/editor/canvas-controls/commit-canvas-write.js'

import type { MessageHandlers } from '#transport'

import { useBridge, useEditHandlers } from '#bridge'
import { useCanvas } from '#canvas'
import { type NativeMessages } from '#protocol'
import { useSelection } from '#selection'

import { knobDrags } from './knob-drags.js'

type Doc = PageDocument<SchemaRegistry>

/**
 * Moves the selected component's spacing knobs for native: a drag between knob.begin and knob.end is one undo step
 * that writes only its own knob and ends once the selection leaves its node; each knob.step outside a drag is its own.
 * Writes reach the frames' layout before the next paint, so the overlay measures them at once.
 */
export function useNodeKnobs(doc: Doc) {
  const canvas = useCanvas()
  const selection = useSelection()
  const { readOnly } = useBridge().configure
  const drags = useMemo(
    () =>
      knobDrags(doc, (write) =>
        commitFramesWrite(
          canvas.frames.map(({ id }) => id),
          write,
        ),
      ),
    [doc, canvas],
  )
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'knob.begin': (ref) => drags.begin(ref),
      'knob.set': (set) => drags.set(set),
      'knob.step': (step) => drags.step(step),
      'knob.end': ({ cancel }) => drags.end(cancel),
    }),
    [drags],
  )
  useEffect(
    () => selection.subscribe(({ nodeIds }) => drags.leave(nodeIds)),
    [selection, drags],
  )
  useEffect(() => () => drags.end(false), [drags, readOnly])
  useEditHandlers(handlers)
}
