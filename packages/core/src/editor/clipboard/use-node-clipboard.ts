'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import {
  type NodeSnapshot,
  type PageDocument,
  type SchemaRegistry,
  encodeUpdateBase64,
  isSnapshotCompatible,
} from '#cms'
import { useOptionalToast } from '#ui/toast'

import { isSelectableNode } from '../node-keys/node-relations.js'
import {
  useRemoveNode,
  useSelectNodeAfterUpdate,
} from '../node-keys/use-node-selection.js'
import { getNodeLabel } from '../node-label.js'
import {
  clipboardSnapshot,
  useNodeClipboardStore,
} from './node-clipboard-store.js'
import { messages } from './node-clipboard.lang.js'

type Doc = PageDocument<SchemaRegistry>

/**
 * Where a paste lands for `nodeId`: after it, else inside its first slot that
 * takes the copied type; the document root when nothing is targeted.
 */
function pastePlacement(
  doc: Doc,
  snapshot: NodeSnapshot,
  nodeId: string | null,
) {
  if (!isSnapshotCompatible(snapshot, doc.registry, doc.documentId)) {
    return null
  }
  const fits = (targetId: string, position: 'after' | 'inside') =>
    doc.canDropType(snapshot.rootType, targetId, position)
  if (!nodeId) {
    return fits('root', 'inside')
      ? { targetId: 'root', position: 'inside' as const }
      : null
  }
  if (fits(nodeId, 'after')) {
    return { targetId: nodeId, position: 'after' as const }
  }
  const slot = doc.getChildren(nodeId).find((id) => fits(id, 'inside'))
  return slot ? { targetId: slot, position: 'inside' as const } : null
}

function countComponents(doc: Doc, nodeId: string) {
  const descendants = doc.tree.getAllDescendants(nodeId)
  return 1 + descendants.filter((id) => isSelectableNode(doc, id)).length
}

/**
 * Copy, cut and paste of nodes of `doc` through the node clipboard shared by
 * all open tabs.
 */
export function useNodeClipboard(doc: Doc) {
  const intl = useIntl()
  const toast = useOptionalToast()
  const entry = useNodeClipboardStore((state) => state.entry)

  const capture = useCallback(
    (nodeId: string, cut: boolean) => {
      const node = doc.getNode(nodeId)
      if (!node || !isSelectableNode(doc, nodeId)) return false
      useNodeClipboardStore.getState().put({
        label: getNodeLabel(nodeId, node, doc, intl),
        count: countComponents(doc, nodeId),
        cut,
        snapshot: encodeUpdateBase64(doc.copyNode(nodeId)),
      })
      return true
    },
    [doc, intl],
  )

  const copy = useCallback(
    (nodeId: string) => {
      capture(nodeId, false)
    },
    [capture],
  )

  const remove = useRemoveNode(doc)
  const cut = useCallback(
    (nodeId: string) => {
      if (capture(nodeId, true)) remove(nodeId)
    },
    [capture, remove],
  )

  const resolvePaste = useCallback(
    (nodeId: string | null) => {
      const snapshot = entry && clipboardSnapshot(entry)
      const placement = snapshot && pastePlacement(doc, snapshot, nodeId)
      return snapshot && placement ? { snapshot, ...placement } : null
    },
    [doc, entry],
  )

  const selectPasted = useSelectNodeAfterUpdate()
  /** Pastes relative to `nodeId` (or at the root) and selects the new node. */
  const paste = useCallback(
    (nodeId: string | null) => {
      const target = resolvePaste(nodeId)
      if (!target) {
        if (entry) {
          toast?.add({
            type: 'error',
            title: intl.formatMessage(messages.cannotPaste, {
              name: entry.label,
            }),
          })
        }
        return
      }
      doc.undoManager.stopCapturing()
      selectPasted(
        doc.pasteNode(target.snapshot, target.targetId, target.position),
      )
    },
    [doc, entry, intl, toast, resolvePaste, selectPasted],
  )

  const canPaste = useCallback(
    (nodeId: string | null) => resolvePaste(nodeId) != null,
    [resolvePaste],
  )

  return useMemo(
    () => ({ hasEntry: entry != null, copy, cut, paste, canPaste }),
    [entry, copy, cut, paste, canPaste],
  )
}
