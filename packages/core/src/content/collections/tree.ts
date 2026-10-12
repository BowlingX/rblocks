/** An item of a tree collection with the items below it. */
export interface CollectionTreeNode<T> {
  item: T
  children: CollectionTreeNode<T>[]
}

type TreeItem = { id: string; tree: { ids: readonly string[] } | null }

/** A stored tree path as `toTree` reads it; null outside trees. */
export const treeOfPath = (
  ids: readonly (string | null)[] | null | undefined,
) => (ids ? { ids: ids.filter((id) => id !== null) } : null)

/** The ids of the items above an item, from its root down. */
export const idsAbove = ({ tree }: Pick<TreeItem, 'tree'>) =>
  tree?.ids.slice(0, -1) ?? []

/** The items as trees, each below the nearest item above it that is among them, children in item order; items with none above them among them are roots. */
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

/** The items above `item` that are among `items`, from its root down to its parent, e.g. for breadcrumbs. */
export function ancestorsOf<T extends TreeItem>(
  items: readonly T[],
  item: TreeItem,
) {
  const byId = new Map(items.map((entry) => [entry.id, entry]))
  return idsAbove(item).flatMap((id) => byId.get(id) ?? [])
}
