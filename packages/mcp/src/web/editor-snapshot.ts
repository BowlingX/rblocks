import type { WorkspaceTarget } from '@rblocks/core/app'
import type { useDocumentSyncStore } from '@rblocks/core/editor'
import type { DocumentNavigationContextValue } from '@rblocks/core/internal/editor/document-navigation.jsx'
import type { EditorStore } from '@rblocks/core/internal/editor/store.js'

import { treeKindOf } from '#tools/tree-kind.js'

type SyncState = ReturnType<typeof useDocumentSyncStore.getState>

export interface EditorSnapshotInput {
  target: WorkspaceTarget | null
  preview: boolean
  sync: Pick<
    SyncState,
    | 'activeDocumentId'
    | 'activeVariantId'
    | 'lifecycle'
    | 'connectionStatus'
    | 'syncStatus'
    | 'online'
  >
  nav: Pick<DocumentNavigationContextValue, 'currentDoc' | 'stack'> | null
  selection: Pick<
    EditorStore,
    'selectedNodeId' | 'selectedParentNodeId' | 'selectedIsSymbol'
  >
}

export function routeOf(target: WorkspaceTarget) {
  return { kind: treeKindOf(target.kind), rowId: target.treeRowId }
}

function documentOf(
  nav: EditorSnapshotInput['nav'],
  sync: EditorSnapshotInput['sync'],
) {
  const root = nav?.stack[0]?.doc
  if (!root || !sync.activeDocumentId || !sync.activeVariantId) return null
  return {
    documentId: sync.activeDocumentId,
    variantId: sync.activeVariantId,
    name: root.getName(),
    type: root.getDocType(),
    lifecycle: sync.lifecycle,
    connectionStatus: sync.connectionStatus,
    syncStatus: sync.syncStatus,
    online: sync.online,
  }
}

function selectionOf(
  nav: EditorSnapshotInput['nav'],
  selection: EditorSnapshotInput['selection'],
) {
  const nodeId = selection.selectedNodeId
  if (!nav || !nodeId || !nav.currentDoc.getNode(nodeId)) return null
  return {
    nodeId,
    type: nav.currentDoc.getNodeType(nodeId),
    name: nav.currentDoc.getNodeName(nodeId),
    parentNodeId: selection.selectedParentNodeId,
    isSymbol: selection.selectedIsSymbol,
  }
}

export function editorSnapshotOf(input: EditorSnapshotInput) {
  return {
    route: input.target
      ? { ...routeOf(input.target), preview: input.preview }
      : null,
    document: documentOf(input.nav, input.sync),
    symbolStack: (input.nav?.stack ?? []).flatMap((entry) =>
      entry.symbolId ? [entry.symbolId] : [],
    ),
    selection: selectionOf(input.nav, input.selection),
  }
}
