import type { ItemReferenceValue } from '#fields/reference/types.js'
import type { CollectionSchema } from '#schema/collection.js'

import { isItemReference } from '#fields/reference/helpers.js'
import { referenceFieldTarget } from '#fields/reference/targets.js'

const EXPAND_HOPS_MAX = 3
const EXPAND_PATHS_MAX = 16

type PathTree = Map<string, PathTree>

/** The collections a reference path passes through, up to its first segment that is no reference field. */
function pathTargets(collection: CollectionSchema, path: string) {
  const targets: CollectionSchema[] = []
  let current = collection
  for (const segment of path.split('.')) {
    const target = referenceFieldTarget(current, segment)
    if (!target) break
    targets.push(target)
    current = target
  }
  return targets
}

/** The collection a reference path ends at; undefined when one of its segments is no reference field. */
export function pathTarget(collection: CollectionSchema, path: string) {
  const targets = pathTargets(collection, path)
  return targets.length === path.split('.').length ? targets.at(-1) : undefined
}

/** The collections the reference paths of a collection lead to, e.g. to tag cached reads that expand them. */
export function referencedCollections(
  collection: CollectionSchema,
  paths: readonly string[],
) {
  return [...new Set(paths.flatMap((path) => pathTargets(collection, path)))]
}

/** `paths` checked against the collection's reference fields, with the paths they pass through, deduplicated and sorted so equal reads send equal paths. */
export function expandPaths(
  collection: CollectionSchema,
  paths: readonly string[],
) {
  const expanded = new Set<string>()
  for (const path of paths) {
    const segments = path.split('.')
    if (segments.length > EXPAND_HOPS_MAX) {
      throw new Error(`expand "${path}" goes more than 3 references deep.`)
    }
    if (!pathTarget(collection, path)) {
      throw new Error(
        `expand "${path}" does not follow reference fields of collection "${collection.name}".`,
      )
    }
    for (const [index] of segments.entries()) {
      expanded.add(segments.slice(0, index + 1).join('.'))
    }
  }
  if (expanded.size > EXPAND_PATHS_MAX) {
    throw new Error(`expand takes at most ${EXPAND_PATHS_MAX} paths.`)
  }
  return [...expanded].toSorted()
}

function pathTree(paths: readonly string[]) {
  const tree: PathTree = new Map()
  for (const path of paths) {
    let node = tree
    for (const segment of path.split('.')) {
      const next = node.get(segment) ?? new Map()
      node.set(segment, next)
      node = next
    }
  }
  return tree
}

type ExpandedReference = ItemReferenceValue & {
  item?: { id: string; data: object } | null
}

/** The references a value holds, single or listed. */
export function referencesIn(value: unknown): ExpandedReference[] {
  return (Array.isArray(value) ? value : [value]).filter((entry) =>
    isItemReference(entry),
  )
}

/** The item with each reference in the fields of `below` replaced by what `mapReference` makes of it with that field's subtree. */
export function mapReferences<T extends { data: object }, S>(
  item: T,
  below: Iterable<readonly [string, S]>,
  mapReference: (reference: ExpandedReference, subtree: S) => unknown,
): T {
  const data = item.data as Record<string, unknown>
  const mapValue = (value: unknown, subtree: S) =>
    isItemReference(value) ? mapReference(value, subtree) : value
  const fields = [...below].map(([field, subtree]) => {
    const value = data[field]
    return [
      field,
      Array.isArray(value)
        ? value.map((entry) => mapValue(entry, subtree))
        : mapValue(value, subtree),
    ]
  })
  return fields.length === 0
    ? item
    : { ...item, data: { ...data, ...Object.fromEntries(fields) } }
}

function expandTree<T extends { data: object }>(
  item: T,
  tree: PathTree,
  itemOf: (reference: ItemReferenceValue) => { data: object } | null,
): T {
  return mapReferences(item, tree, (reference, below) => {
    const found = itemOf(reference)
    return { ...reference, item: found && expandTree(found, below, itemOf) }
  })
}

/** The item with each reference along `paths` carrying what `itemOf` finds for it under `item`. */
export function withReferencedItems<T extends { data: object }>(
  item: T,
  paths: readonly string[],
  itemOf: (reference: ItemReferenceValue) => { data: object } | null,
) {
  return expandTree(item, pathTree(paths), itemOf)
}
