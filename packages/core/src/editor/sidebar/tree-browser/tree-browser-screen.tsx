'use client'

import type {
  CommandTreeDescriptor,
  TreeOperations,
  TreeRowLike,
} from '#cms/tree-core'

import {
  WORKSPACE_BASE_SEGMENT,
  type WorkspaceKind,
} from '#app/routes/editor/workspace-path.js'

import { type NestingPolicy } from './nesting-policy.js'
import {
  TreeBrowserPanel,
  type TreeBrowserDisplayProps,
} from './tree-browser-panel.js'
import {
  type BrowserNode,
  useTreeBrowserActions,
} from './use-tree-browser-actions.js'
import {
  type TreeController,
  useTreeBrowserView,
} from './use-tree-browser-view.js'
import { useTreeNodeLabel } from './use-tree-node-label.js'

interface TreeBrowserScreenProps<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends BrowserNode,
> extends TreeBrowserDisplayProps<TNode> {
  tree: TreeController<TNode>
  /** Supplies the settings and duplicate mutations of this tree. */
  descriptor: CommandTreeDescriptor<TOps, TRow, TNode>
  kind: WorkspaceKind
  canBeChildOf: NestingPolicy
  nestingTypeOf?: (node: TNode) => string
  /** Show a per-node "History…" action (documents + symbols; never templates). */
  withHistory?: boolean
  selectedId?: string | null
  onSelect?: (rowId: string | null) => void
}

export function TreeBrowserScreen<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends BrowserNode,
>({
  tree,
  descriptor,
  kind,
  canBeChildOf,
  nestingTypeOf,
  withHistory,
  selectedId,
  onSelect,
  ...display
}: TreeBrowserScreenProps<TOps, TRow, TNode>) {
  const view = useTreeBrowserView({
    tree,
    stateKey: WORKSPACE_BASE_SEGMENT[kind],
    onSelect,
    canBeChildOf,
    nestingTypeOf,
    selectedId,
  })
  const nodeLabel = useTreeNodeLabel()
  const { renderNodeActions, dialogs } = useTreeBrowserActions({
    dataSource: tree.dataSource,
    descriptor,
    kind,
    withHistory,
    onDelete: view.handleDelete,
    onSelect,
  })

  return (
    <TreeBrowserPanel
      {...display}
      view={view}
      selectedId={selectedId}
      getNodeLabel={nodeLabel}
      renderNodeActions={renderNodeActions}
      extraChildren={dialogs}
    />
  )
}
