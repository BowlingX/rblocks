import type { FlatTreeNode } from './use-flat-tree.js'

interface TreeActivation {
  canSelect?: (id: string) => boolean
  toggleExpanded: (id: string) => void
  setSelectedId: (id: string | null) => void
  onSelectChange?: (id: string | null) => void
}

/** Selects a row, or toggles its expansion when `canSelect` refuses it. */
export function activateTreeNode(
  { id, hasChildren }: Pick<FlatTreeNode, 'id' | 'hasChildren'>,
  activation: TreeActivation,
) {
  if (activation.canSelect && !activation.canSelect(id)) {
    if (hasChildren) activation.toggleExpanded(id)
    return
  }
  activation.setSelectedId(id)
  activation.onSelectChange?.(id)
}
