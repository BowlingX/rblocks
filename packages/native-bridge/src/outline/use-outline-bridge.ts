'use client'

import { useEffect, useMemo } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { dropTargetsForNodes } from '@rblocks/core/cms/document.js'
import { outlineLabelText } from '@rblocks/core/internal/editor/node-label.js'
import { useIntl } from 'react-intl'

import type { MessageHandlers } from '#transport'

import { useBridgeHandlers, useEditHandlers, useFrameChannel } from '#bridge'
import { moveNodes, renameNode } from '#commands'
import { type NativeMessages } from '#protocol'

import { observeOutline } from './observe-outline.js'
import { outlineIcons } from './outline-icons.js'
import { outlineSnapshot } from './outline-snapshot.js'

type Doc = PageDocument<SchemaRegistry>

function useOutlineSnapshot(doc: Doc) {
  const intl = useIntl()
  const icon = useMemo(() => outlineIcons(doc.registry), [doc.registry])
  const invalidate = useFrameChannel('outline.snapshot', () =>
    outlineSnapshot(doc, { label: (key) => outlineLabelText(key, intl), icon }),
  )
  useEffect(() => observeOutline(doc, invalidate), [doc, invalidate])
  useEffect(invalidate, [invalidate, intl, icon])
}

/**
 * Streams the node tree to native's outline as `outline.snapshot` and
 * answers its drag and rename messages.
 */
export function useOutlineBridge(doc: Doc) {
  useOutlineSnapshot(doc)
  const queries = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'outline.dropTargets': ({ nodeIds }) => ({
        targets: dropTargetsForNodes(doc, nodeIds),
      }),
    }),
    [doc],
  )
  const edits = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'outline.move': ({ nodeIds, target }) => {
        moveNodes(doc, nodeIds, {
          nodeId: target.targetId,
          position: target.position,
        })
        return {}
      },
      'outline.rename': ({ nodeId, name }) => {
        renameNode(doc, nodeId, name)
        return {}
      },
    }),
    [doc],
  )
  useBridgeHandlers(queries)
  useEditHandlers(edits)
}
