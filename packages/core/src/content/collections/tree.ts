export interface CollectionTreeNode<T> {
  item: T
  children: CollectionTreeNode<T>[]
}

type TreeItem = { id: string; tree: { ids: readonly string[] } | null }

export const treeOfPath = (
  ids: readonly (string | null)[] | null | undefined,
) => (ids ? { ids: ids.filter((id) => id !== null) } : null)

export const idsAbove = ({ tree }: Pick<TreeItem, 'tree'>) =>
  tree?.ids.slice(0, -1) ?? []

/** Nests items below their nearest listed ancestor, keeping item order; the others are roots. */
export function toTree<T extends TreeItem>(items: readonly T[]) {
  const nodes = new Map(
    items.map((item): [string, CollectionTreeNode<T>] => [
      item.id,
      { item, children: [] },
    ]),
  )
  const roots: CollectionTreeNode<T>[] = []
  for (const item of items) {
    const parent = idsAbove(item).findLast((id) => nodes.has(id))
    ;(parent ? nodes.get(parent)!.children : roots).push(nodes.get(item.id)!)
  }
  return roots
}

/** The listed items above `item`, root first, e.g. for breadcrumbs. */
export function ancestorsOf<T extends TreeItem>(
  items: readonly T[],
  item: TreeItem,
) {
  const byId = new Map(items.map((entry) => [entry.id, entry]))
  return idsAbove(item).flatMap((id) => byId.get(id) ?? [])
}
