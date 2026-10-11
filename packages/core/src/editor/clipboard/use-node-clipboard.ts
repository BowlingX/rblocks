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

import { placementFor } from '../insert/insert-placement.js'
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

const PASTE_ORDER = ['after', 'inside'] as const

function pastePlacement(
  doc: Doc,
  snapshot: NodeSnapshot,
  nodeId: string | null,
) {
  if (!isSnapshotCompatible(snapshot, doc.registry, doc.documentId)) {
    return null
  }
  return placementFor(doc, snapshot.rootType, nodeId, PASTE_ORDER)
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
        doc.pasteNode(target.snapshot, target.nodeId, target.position),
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
