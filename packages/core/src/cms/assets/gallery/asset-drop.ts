import type { DropPosition, TreeDropEvent } from '#/ui/tree/tree-context.jsx'
import type { TreeDataSource, TreeNode } from '#/ui/tree/tree-data-source.js'

import { folderOnlyNesting } from '#editor/sidebar/tree-browser/nesting-policy.js'

export function resolveAssetDropParent(
  event: TreeDropEvent,
  dataSource: TreeDataSource,
  galleryRootId: string,
): string | null {
  const parentId =
    event.position === 'inside'
      ? event.targetId
      : (dataSource.getNode(event.targetId)?.parentId ?? null)
  return parentId === galleryRootId ? null : parentId
}

function effectiveParentType<TNode extends TreeNode & { nodeType: string }>(
  dataSource: TreeDataSource<TNode>,
  target: TNode,
  position: DropPosition,
): string {
  if (position === 'inside') return target.nodeType
  if (!target.parentId) return 'root'
  return dataSource.getNode(target.parentId)?.nodeType ?? 'root'
}

export function galleryCanDrop<TNode extends TreeNode & { nodeType: string }>(
  target: TNode,
  position: DropPosition,
  draggedId: string | null,
  dataSource: TreeDataSource<TNode>,
): boolean {
  if (draggedId === null) {
    return (
      position === 'inside' &&
      (target.nodeType === 'folder' || target.nodeType === 'root')
    )
  }
  const dragged = dataSource.getNode(draggedId)
  if (!dragged) return false
  return folderOnlyNesting(
    dragged.nodeType,
    effectiveParentType(dataSource, target, position),
  )
}
