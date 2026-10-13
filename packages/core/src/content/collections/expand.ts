import type { ItemReferenceValue } from '#fields/reference/types.js'
import type {
  CollectionRegistry,
  CollectionSchema,
} from '#schema/collection.js'

import { isItemReference } from '#fields/reference/helpers.js'
import { referenceFieldTarget } from '#fields/reference/targets.js'

import type { ReferrersEntry } from './types.js'

import { orderVariables } from './order-variables.js'

const EXPAND_HOPS_MAX = 3
const EXPAND_PATHS_MAX = 16
const ANCESTORS = '$ancestors'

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

/** The top-level reference fields among `keys` that point at a tree collection. */
export const treeReferenceKeys = (
  collection: CollectionSchema,
  keys: readonly string[],
) =>
  keys.filter(
    (key) => referenceFieldTarget(collection, key)?.parentField !== undefined,
  )

/** The fields a filter compares with `within`. */
export const withinKeys = (where: object | null | undefined) =>
  Object.entries(where ?? {}).flatMap(([key, condition]) =>
    typeof condition === 'object' && condition !== null && 'within' in condition
      ? [key]
      : [],
  )

type Referrers = Readonly<Record<string, ReferrersEntry>>

/** A `referencedBy` entry with its collection resolved. */
export type ReferrerRead = ReferrersEntry & { collection: CollectionSchema }

/** The collection a `referencedBy` entry reads: the one it gives, or the one of `registry` it names. */
function referrerCollection(
  alias: string,
  entry: ReferrersEntry,
  registry: CollectionRegistry | undefined,
) {
  if (typeof entry.collection !== 'string') return entry.collection
  const named = registry?.[entry.collection]
  if (!named) {
    throw new Error(
      `referencedBy "${alias}": collection "${entry.collection}" is not registered.`,
    )
  }
  return named
}

/** `referencedBy` with every entry naming its collection, e.g. for a cache key; `collections` resolves the names again. */
export function referrerNames(referencedBy: Referrers | undefined) {
  if (!referencedBy) return
  const named: Record<string, ReferrersEntry> = {}
  for (const [alias, entry] of Object.entries(referencedBy)) {
    named[alias] = {
      ...entry,
      collection:
        typeof entry.collection === 'string'
          ? entry.collection
          : entry.collection.name,
    }
  }
  return named
}

/** The collections a read depends on: its own, those its `expand` paths lead to, the trees its `subtrees` reference fields read below an item, and those its `referencedBy` entries read, resolved through `registry` when they name them, e.g. to tag cached reads. */
export function readCollections(
  collection: CollectionSchema,
  read: {
    expand?: readonly string[]
    subtrees?: readonly string[]
    referencedBy?: Referrers
  },
  registry?: CollectionRegistry,
) {
  return [
    ...new Set([
      collection,
      ...referencedCollections(collection, read.expand ?? []),
      ...(read.subtrees ?? []).flatMap(
        (key) => referenceFieldTarget(collection, key) ?? [],
      ),
      ...Object.entries(read.referencedBy ?? {}).map(([alias, entry]) =>
        referrerCollection(alias, entry, registry),
      ),
    ]),
  ]
}

/** A read's `referencedBy` entries in alias order, their collections resolved through `registry` when named, checked to point at items of `collection`; throws for an entry that does not. */
export function referrerReads(
  collection: CollectionSchema,
  referencedBy: Referrers | undefined,
  registry?: CollectionRegistry,
): [string, ReferrerRead][] {
  const reads = Object.entries(referencedBy ?? {})
    .toSorted(([left], [right]) => left.localeCompare(right))
    .map(([alias, entry]): [string, ReferrerRead] => [
      alias,
      { ...entry, collection: referrerCollection(alias, entry, registry) },
    ])
  for (const [alias, entry] of reads) {
    if (
      referenceFieldTarget(entry.collection, entry.field)?.name !==
      collection.name
    ) {
      throw new Error(
        `referencedBy "${alias}": field "${entry.field}" of collection "${entry.collection.name}" does not reference collection "${collection.name}".`,
      )
    }
    if (entry.within && !collection.parentField) {
      throw new Error(
        `referencedBy "${alias}": collection "${collection.name}" is no tree, so it reads no items within.`,
      )
    }
  }
  return reads
}

/** The API variables of a read with the checked `reads`: one read per entry, each projecting its own fields. */
export function referencedByVariables(
  reads: readonly (readonly [string, ReferrerRead])[],
) {
  const entries = reads.map(([, entry]) => entry)
  return {
    referencedBy: entries.map((entry) => ({
      collection: entry.collection.name,
      field: entry.field,
      within: entry.within ?? false,
      ...orderVariables(entry),
      first: entry.first ?? null,
      fields: entry.fields ? [...entry.fields] : null,
    })),
    withReferencedBy: entries.length > 0,
  }
}

/** The reference segments of an expand path; throws for a path the collection cannot expand. */
function referenceSegments(collection: CollectionSchema, path: string) {
  const segments = path.split('.')
  const ancestors = segments.at(-1) === ANCESTORS
  const references = ancestors ? segments.slice(0, -1) : segments
  if (references.length > EXPAND_HOPS_MAX) {
    throw new Error(`expand "${path}" goes more than 3 references deep.`)
  }
  const target = references.reduce<CollectionSchema | undefined>(
    (current, segment) => current && referenceFieldTarget(current, segment),
    collection,
  )
  if (!target) {
    throw new Error(
      `expand "${path}" does not follow reference fields of collection "${collection.name}".`,
    )
  }
  if (ancestors && !target.parentField) {
    throw new Error(
      `expand "${path}": collection "${target.name}" is no tree, so its items have no ancestors.`,
    )
  }
  return references
}

/** `paths` checked against the collection's reference fields, with the paths they pass through, deduplicated and sorted so equal reads send equal paths. */
export function expandPaths(
  collection: CollectionSchema,
  paths: readonly string[],
) {
  const expanded = new Set<string>()
  for (const path of paths) {
    const references = referenceSegments(collection, path)
    for (const [index] of references.entries()) {
      expanded.add(references.slice(0, index + 1).join('.'))
    }
    expanded.add(path)
  }
  if (expanded.size > EXPAND_PATHS_MAX) {
    throw new Error(`expand takes at most ${EXPAND_PATHS_MAX} paths.`)
  }
  return [...expanded].toSorted()
}

const isAncestorsPath = (path: string) =>
  path === ANCESTORS || path.endsWith(`.${ANCESTORS}`)

/** The API variables of a read expanding the normalized `paths`: the reference paths, and whether the items, or the referenced items, carry the items above them. */
export function expandVariables(paths: readonly string[]) {
  const expand = paths.filter((path) => !isAncestorsPath(path))
  return {
    expand,
    withExpand: expand.length > 0,
    withAncestors: paths.includes(ANCESTORS),
    withReferencedAncestors: paths.some(
      (path) => path !== ANCESTORS && isAncestorsPath(path),
    ),
  }
}

function pathTree(paths: readonly string[]) {
  const tree: PathTree = new Map()
  for (const path of paths.filter((entry) => !isAncestorsPath(entry))) {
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
