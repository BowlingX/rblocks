'use client'

import { useCallback } from 'react'

import type { WorkspaceKind } from '#app/routes/editor/workspace-path.js'
import type {
  CommandTreeDescriptor,
  TreeOperations,
  TreeRowLike,
} from '#cms/tree-core'
import type { TreeDataSource, TreeNode } from '#ui/tree/tree-data-source.js'

import { useOpenSitePreview } from '#app/routes/preview/use-open-site-preview.js'
import {
  type SettingsNode,
  useTreeNodeSettings,
} from '#editor/tree-node-settings'

import { TreeNodeActions } from './tree-node-actions.js'
import { useTreeHistory } from './use-tree-history.js'
import { useTreeReferenceActions } from './use-tree-reference-actions.js'

export type BrowserNode = TreeNode &
  SettingsNode & {
    documentId: string | null
  }

interface UseTreeBrowserActionsArgs<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends BrowserNode,
> {
  dataSource: TreeDataSource<TNode> | null
  descriptor: CommandTreeDescriptor<TOps, TRow, TNode>
  kind: WorkspaceKind
  withHistory?: boolean
  onDelete: (nodeId: string) => Promise<void>
  onSelect?: (rowId: string | null) => void
}

/** The per-row menu of a content tree and the dialogs its items open. */
export function useTreeBrowserActions<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends BrowserNode,
>({
  dataSource,
  descriptor,
  kind,
  withHistory,
  onDelete,
  onSelect,
}: UseTreeBrowserActionsArgs<TOps, TRow, TNode>) {
  const history = useTreeHistory(dataSource)
  const references = useTreeReferenceActions(dataSource, onDelete)
  const settings = useTreeNodeSettings(descriptor, kind, dataSource, onSelect)
  const { requestDelete, showReferencedBy } = references
  const { openSettings, duplicate } = settings
  const openHistory = withHistory ? history.openHistory : undefined
  const { open, enabled, pending } = useOpenSitePreview()
  const openDraft = useCallback(
    (id: string) => {
      void open({ documentId: id }, false)
    },
    [open],
  )
  const openLive = useCallback(
    (id: string) => {
      void open({ documentId: id }, true)
    },
    [open],
  )
  const canOpenSite = kind === 'document' && enabled && !pending

  const renderNodeActions = useCallback(
    (nodeId: string) => (
      <TreeNodeActions
        nodeId={nodeId}
        node={dataSource?.getNode(nodeId)}
        onDelete={requestDelete}
        onEdit={openSettings}
        onDuplicate={duplicate}
        onHistory={openHistory}
        onReferencedBy={showReferencedBy}
        onOpenDraft={canOpenSite ? openDraft : undefined}
        onOpenLive={canOpenSite ? openLive : undefined}
      />
    ),
    [
      dataSource,
      requestDelete,
      openSettings,
      duplicate,
      openHistory,
      showReferencedBy,
      canOpenSite,
      openDraft,
      openLive,
    ],
  )

  const dialogs = (
    <>
      {withHistory ? history.dialog : null}
      {references.dialogs}
      {settings.dialog}
    </>
  )

  return { renderNodeActions, dialogs }
}
