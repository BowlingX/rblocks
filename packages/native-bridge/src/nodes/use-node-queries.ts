'use client'

import { useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { dropTargetsForNodes } from '@rblocks/core/cms/document.js'
import { type IntlShape, useIntl } from 'react-intl'

import type { MessageHandlers } from '#transport'

import { useBridgeHandlers } from '#bridge'
import {
  type CanvasValue,
  clientPointOf,
  createNodeRectCache,
  useCanvas,
} from '#canvas'
import { nodeHitAt } from '#canvas/node-at-point.js'
import { copyNode, insertOptions, insertTargets, nodeCommands } from '#commands'
import { nodeLabel } from '#measure'
import { type NativeMessages } from '#protocol'
import { pressedField, useEditsInPlace, useRichtext } from '#richtext'
import { useSelection } from '#selection'
import { componentOf } from '#selection/hit-test.js'

import { dropAt, insertAt } from './drop-target.js'

type Doc = PageDocument<SchemaRegistry>

function nodeRects(
  canvas: CanvasValue,
  doc: Doc,
  intl: IntlShape,
  nodeId: string,
) {
  return {
    nodeId,
    label: nodeLabel(doc, intl, nodeId),
    isSymbol: Boolean(doc.getSymbolRefId(nodeId)),
    rects: createNodeRectCache(canvas).of(nodeId),
  }
}

/** Answers native's questions about nodes: the one under a point, where dragged nodes and a new component can drop and land, which commands run, and their copies. */
export function useNodeQueries(doc: Doc) {
  const canvas = useCanvas()
  const richtext = useRichtext()
  const intl = useIntl()
  const editable = useEditsInPlace()
  const selection = useSelection()
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'node.at': ({ point }) => {
        const hit = nodeHitAt(canvas.surface, doc, clientPointOf(canvas, point))
        const nodeId = componentOf(doc, hit)
        return {
          node: nodeId ? nodeRects(canvas, doc, intl, nodeId) : null,
          editsText: editable && pressedField(richtext, hit) !== null,
        }
      },
      'node.dropTargets': ({ nodeIds }) => ({
        targets: dropTargetsForNodes(doc, nodeIds),
      }),
      'node.dropTarget': ({ nodeIds, point }) => ({
        drop: dropAt(canvas, doc, point, nodeIds),
      }),
      'node.commands': ({ nodeIds, snapshot }) =>
        nodeCommands(doc, nodeIds, snapshot),
      'node.insertOptions': async ({ target }) => ({
        options: await insertOptions(doc, selection.getState().nodeIds, target),
      }),
      'node.insertTargets': ({ content }) => ({
        targets: insertTargets(doc, content),
      }),
      'node.insertTarget': ({ content, point }) => ({
        drop: insertAt(canvas, doc, point, content),
      }),
      'node.copy': ({ nodeId }) => copyNode(doc, intl, nodeId),
    }),
    [canvas, doc, intl, richtext, editable, selection],
  )
  useBridgeHandlers(handlers)
}
