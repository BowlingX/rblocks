'use client'

import { useCallback } from 'react'

import { useIntl } from 'react-intl'

import type { WorkspaceKind } from '#app/routes/editor/workspace-path.js'
import type { TreeDataSource, TreeNode } from '#ui/tree/tree-data-source.js'

import { hasHomepage } from '#cms/document-tree'
import {
  type CommandTreeDescriptor,
  type TreeOperations,
  type TreeRowLike,
  parentSlugPath,
  useTreeNodeCommands,
} from '#cms/tree-core'
import { useTreeNodeLabel } from '#editor/sidebar/tree-browser/use-tree-node-label.js'
import { useDialogSubject } from '#ui/dialog'
import { useToast } from '#ui/toast'

import type { SlugMode } from './tree-node-settings-schema.js'

import {
  TreeNodeSettingsDialog,
  type TreeNodeSettingsSubject,
} from './tree-node-settings-dialog.js'
import { messages } from './tree-node-settings.lang.js'

export interface SettingsNode extends TreeNode {
  name: string
  slug: string | null
  slugPath: string | null
  icon: string | null
  nodeType: string
}

function slugModeOf<TNode extends SettingsNode>(
  tree: WorkspaceKind,
  node: TNode,
  dataSource: TreeDataSource<TNode>,
): SlugMode {
  if (tree !== 'document') return 'required'
  if (node.nodeType === 'folder') return 'none'
  if (node.parentId || dataSource.getChildren(node.id).length > 0) {
    return 'required'
  }
  const siblings = dataSource.getChildren('root').flatMap((id) => {
    const sibling = dataSource.getNode(id)
    return sibling && sibling.id !== node.id ? [sibling] : []
  })
  return hasHomepage(siblings) ? 'required' : 'optional'
}

/** The "Edit…" dialog and "Duplicate" action of a content tree; render `dialog` next to the tree. */
export function useTreeNodeSettings<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends SettingsNode,
>(
  descriptor: CommandTreeDescriptor<TOps, TRow, TNode>,
  tree: WorkspaceKind,
  dataSource: TreeDataSource<TNode> | null,
  onDuplicated?: (rowId: string) => void,
) {
  const intl = useIntl()
  const toast = useToast()
  const nodeLabel = useTreeNodeLabel()
  const { updateNode, duplicateNode } = useTreeNodeCommands(descriptor)
  const settings = useDialogSubject<TreeNodeSettingsSubject>()
  const { show } = settings

  const openSettings = useCallback(
    (nodeId: string) => {
      const node = dataSource?.getNode(nodeId)
      if (!dataSource || !node) return
      show({
        nodeId,
        label: nodeLabel(node),
        name: node.name,
        slug: node.slug,
        icon: node.icon,
        slugMode: slugModeOf(tree, node, dataSource),
        slugPrefix: parentSlugPath(node),
      })
    },
    [dataSource, show, nodeLabel, tree],
  )

  const duplicate = useCallback(
    async (nodeId: string) => {
      const node = dataSource?.getNode(nodeId)
      try {
        const row = await duplicateNode(nodeId)
        if (row) onDuplicated?.(row.rowId)
      } catch {
        toast.add({
          title: intl.formatMessage(messages.duplicateFailed, {
            name: node ? nodeLabel(node) : '',
          }),
          type: 'error',
        })
      }
    },
    [dataSource, duplicateNode, onDuplicated, toast, intl, nodeLabel],
  )

  const dialog = (
    <TreeNodeSettingsDialog
      open={settings.open}
      subject={settings.subject}
      onClose={settings.close}
      onOpenChangeComplete={settings.onOpenChangeComplete}
      onSave={updateNode}
    />
  )

  return { openSettings, duplicate, dialog }
}
