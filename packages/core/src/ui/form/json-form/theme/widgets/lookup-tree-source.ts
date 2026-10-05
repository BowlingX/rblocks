import type { LookupOption, LookupPrimitive } from '#schema'

import { lookupValueKey } from '#schema/lookup-options.js'
import {
  createStaticDataSource,
  type StaticDataSourceNode,
  type StaticTreeNode,
} from '#ui/tree/adapters'

interface TreeNodeData extends StaticTreeNode {
  children: StaticTreeNode[]
  image: string | undefined
  selectable: boolean
}

/** Tree node ids are value keys; for primitives a key parses back to its value. */
export function lookupValueOf(key: string) {
  return JSON.parse(key) as LookupPrimitive
}

export function isLookupNodeSelectable(node: StaticDataSourceNode) {
  return node.data['selectable'] !== false
}

export function lookupNodeImage(node: StaticDataSourceNode) {
  return node.data['image'] as string | undefined
}

/** Nests flat options by `parent` into a tree data source; options with children start expanded. */
export function createLookupTreeSource(options: readonly LookupOption[]) {
  const nodes = new Map<string, TreeNodeData>(
    options.map((option) => {
      const id = lookupValueKey(option.value)
      const node = {
        id,
        label: option.label,
        image: option.image,
        selectable: option.selectable !== false,
        children: [],
      }
      return [id, node]
    }),
  )
  const roots: StaticTreeNode[] = []
  const expanded = new Set<string>()
  for (const option of options) {
    const node = nodes.get(lookupValueKey(option.value))!
    const parent =
      option.parent === undefined
        ? undefined
        : nodes.get(lookupValueKey(option.parent))
    if (parent) expanded.add(parent.id)
    ;(parent?.children ?? roots).push(node)
  }
  return { source: createStaticDataSource(roots), expandedIds: [...expanded] }
}
