'use client'

import { useEffect, useMemo, useRef } from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { dropTargetsForNodes } from '@rblocks/core/cms/document.js'
import { outlineLabelText } from '@rblocks/core/internal/editor/node-label.js'
import { useIntl } from 'react-intl'

import type { MessageHandlers } from '#transport'

import {
  useBridge,
  useBridgeHandlers,
  useEditHandlers,
  useFrameChannel,
  useNativeCapability,
} from '#bridge'
import { moveNodes, renameNode } from '#commands'
import { type NativeMessages } from '#protocol'

import { observeOutline } from './observe-outline.js'
import { outlineIconSender } from './outline-icons.js'
import { outlineSnapshot } from './outline-snapshot.js'

type Doc = PageDocument<SchemaRegistry>

function OutlineSnapshot({ doc }: { doc: Doc }) {
  const intl = useIntl()
  const { runtime } = useBridge()
  const sendIcons = useRef<ReturnType<typeof outlineIconSender> | null>(null)
  const invalidate = useFrameChannel('outline.snapshot', () => {
    const rows = outlineSnapshot(doc, (key) => outlineLabelText(key, intl))
    void sendIcons.current?.(rows)
    return { rows }
  })
  useEffect(() => {
    const stopped = new AbortController()
    sendIcons.current = outlineIconSender(
      doc,
      (icons) => {
        runtime.emit('outline.icons', { icons })
      },
      stopped.signal,
    )
    invalidate()
    return () => stopped.abort()
  }, [doc, runtime, invalidate])
  useEffect(() => observeOutline(doc, invalidate), [doc, invalidate])
  useEffect(invalidate, [invalidate, intl])
  return null
}

/**
 * Answers native's outline drag and rename messages and, once native
 * announced `outline`, streams the node tree as `outline.snapshot` and each
 * icon once as `outline.icons`.
 */
export function OutlineBridge({ doc }: { doc: Doc }) {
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
  return useNativeCapability('outline') ? <OutlineSnapshot doc={doc} /> : null
}
