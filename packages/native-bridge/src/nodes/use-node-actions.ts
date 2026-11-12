'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react'

import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { useNode } from '@rblocks/core/cms'
import { nudgeLayout } from '@rblocks/core/internal/frame/iframe-observer.js'
import { useStore } from 'zustand'

import type { MessageHandlers } from '#transport'

import { useEditHandlers, useFrameChannel } from '#bridge'
import { useCanvas } from '#canvas'
import { selectableParentOf } from '#commands'
import { type NativeMessages, type SelectedNode } from '#protocol'
import { useSelection } from '#selection'

import { useEditorApis } from './editor-apis.js'
import { runNodeAction, selectedNodeOf } from './node-actions.js'

type Doc = PageDocument<SchemaRegistry>

function useParentOf(doc: Doc, nodeId: string | null) {
  const subscribe = useCallback(
    (changed: () => void) => {
      doc.tree.observe(changed)
      return () => doc.tree.unobserve(changed)
    },
    [doc],
  )
  return useSyncExternalStore(subscribe, () =>
    nodeId ? selectableParentOf(doc, nodeId) : null,
  )
}

/** Reports the selected component's parent and editor actions as its props, its place and apis change. */
export function SelectedNodeReport({ doc }: { doc: Doc }) {
  const apis = useEditorApis()
  const nodeId = useStore(useSelection(), ({ nodeIds }) =>
    nodeIds.length === 1 ? nodeIds[0]! : null,
  )
  const node = useNode(doc, nodeId)
  const parentId = useParentOf(doc, nodeId)
  const version = useStore(apis.versions, (state) => state.version)
  const reported = useRef<SelectedNode | null>(null)
  const invalidate = useFrameChannel('selection.node', () => ({
    node: reported.current,
  }))
  useEffect(() => {
    let current = true
    const report = (selected: SelectedNode | null) => {
      if (!current) return
      reported.current = selected
      invalidate()
    }
    if (nodeId && node) {
      void selectedNodeOf(doc, apis, nodeId).then(report, () => report(null))
    } else {
      report(null)
    }
    return () => {
      current = false
    }
  }, [doc, apis, nodeId, node, parentId, version, invalidate])
  return null
}

/** Runs the selected component's editor actions for native. */
export function useNodeActions(doc: Doc) {
  const apis = useEditorApis()
  const canvas = useCanvas()
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'node.runAction': ({ nodeId, actionId }) => {
        const result = runNodeAction(doc, apis, nodeId, actionId)
        if (result.ran) for (const { id } of canvas.frames) nudgeLayout(id)
        return result
      },
    }),
    [doc, apis, canvas],
  )
  useEditHandlers(handlers)
}
