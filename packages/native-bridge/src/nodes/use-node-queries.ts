'use client'

import { useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { dropTargetsForNodes } from '@rblocks/core/cms/document.js'
import { getNodeLabel } from '@rblocks/core/internal/editor/node-label.js'
import { type IntlShape, useIntl } from 'react-intl'

import type { MessageHandlers } from '#transport'

import { useBridge, useBridgeHandlers, useNativeCapability } from '#bridge'
import {
  type CanvasValue,
  clientPointOf,
  createNodeRectCache,
  useCanvas,
} from '#canvas'
import { type NativeMessages, type Point } from '#protocol'
import { useRichtext } from '#richtext'
import { editableFieldAt } from '#richtext/frame-fields.js'
import { nodeAt } from '#selection/hit-test.js'

import { dropAt } from './drop-target.js'

type Doc = PageDocument<SchemaRegistry>

function nodeRectsAt(
  canvas: CanvasValue,
  doc: Doc,
  intl: IntlShape,
  client: Point,
) {
  const nodeId = nodeAt(canvas.surface, doc, client)
  if (!nodeId) return null
  const type = doc.getNodeType(nodeId) ?? ''
  const label = getNodeLabel(nodeId, { type }, doc, intl)
  return { nodeId, label, rects: createNodeRectCache(canvas).of(nodeId) }
}

/** Answers native's questions about nodes: the one under a point, where a drag can drop, and where it lands at a point. */
export function useNodeQueries(doc: Doc) {
  const canvas = useCanvas()
  const richtext = useRichtext()
  const intl = useIntl()
  const { readOnly } = useBridge().configure
  const editable = useNativeCapability('richtext') && !readOnly
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'node.at': ({ point }) => {
        const client = clientPointOf(canvas, point)
        const editsText =
          editable &&
          !richtext.getState().target &&
          editableFieldAt(canvas.surface, doc, client) !== null
        return { node: nodeRectsAt(canvas, doc, intl, client), editsText }
      },
      'node.dropTargets': ({ nodeIds }) => ({
        targets: dropTargetsForNodes(doc, nodeIds),
      }),
      'node.dropTarget': ({ nodeIds, point }) => ({
        drop: dropAt(canvas, doc, point, nodeIds),
      }),
    }),
    [canvas, doc, intl, richtext, editable],
  )
  useBridgeHandlers(handlers)
}
