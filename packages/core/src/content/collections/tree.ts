import { isItemReference } from '#fields/reference/helpers.js'

/** An item of a tree collection with the items below it. */
export interface CollectionTreeNode<T> {
  item: T
  children: CollectionTreeNode<T>[]
}

type TreeItem = { id: string; data: object }

function parentLookup<T extends TreeItem>(
  items: readonly T[],
  parentField: string,
) {
  const byId = new Map(items.map((item) => [item.id, item]))
  const parentOf = (id: string) => {
    const data = byId.get(id)?.data as Record<string, unknown> | undefined
    const reference = data?.[parentField]
    return isItemReference(reference) && byId.has(reference.id)
      ? reference.id
      : null
  }
  return { byId, parentOf }
}

function inCycle(id: string, parentOf: (id: string) => string | null) {
  const seen = new Set<string>()
  for (let current = parentOf(id); current; current = parentOf(current)) {
    if (current === id) return true
    if (seen.has(current)) return false
    seen.add(current)
  }
  return false
}

/** The items as trees by their `parentField`, children in item order. Items whose parent is not among them, or that sit in a cycle, become roots. */
export function toTree<T extends TreeItem>(
  items: readonly T[],
  parentField: string,
) {
  const { parentOf } = parentLookup(items, parentField)
  const nodes = new Map(
    items.map((item): [string, CollectionTreeNode<T>] => [
      item.id,
      { item, children: [] },
    ]),
  )
  const roots: CollectionTreeNode<T>[] = []
  for (const item of items) {
    const parent = parentOf(item.id)
    const node = nodes.get(item.id)!
    if (parent && !inCycle(item.id, parentOf)) {
      nodes.get(parent)!.children.push(node)
    } else {
      roots.push(node)
    }
  }
  return roots
}

/** The items above the item `id`, from its root down to its parent, e.g. for breadcrumbs; a cycle ends the walk. */
export function ancestorsOf<T extends TreeItem>(
  items: readonly T[],
  id: string,
  parentField: string,
) {
  const { byId, parentOf } = parentLookup(items, parentField)
  const ancestors: T[] = []
  const seen = new Set([id])
  for (let current = parentOf(id); current; current = parentOf(current)) {
    if (seen.has(current)) break
    seen.add(current)
    ancestors.push(byId.get(current)!)
  }
  return ancestors.toReversed()
}
