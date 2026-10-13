import { isPlainObject } from 'es-toolkit'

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

export function pathTarget(collection: CollectionSchema, path: string) {
  const targets = pathTargets(collection, path)
  return targets.length === path.split('.').length ? targets.at(-1) : undefined
}

export function referencedCollections(
  collection: CollectionSchema,
  paths: readonly string[],
) {
  return [...new Set(paths.flatMap((path) => pathTargets(collection, path)))]
}

export const treeReferenceKeys = (
  collection: CollectionSchema,
  keys: readonly string[],
) =>
  keys.filter(
    (key) => referenceFieldTarget(collection, key)?.parentField !== undefined,
  )

/** The fields a filter compares with `within`, also inside `$or` and `$not`. */
export function withinKeys(where: object | null | undefined) {
  if (!isPlainObject(where)) return []
  const { $or, $not } = where
  const groups = [where, ...(Array.isArray($or) ? $or : []), $not]
  return [
    ...new Set(
      groups.flatMap((group) =>
        isPlainObject(group)
          ? Object.entries(group).flatMap(([key, condition]) =>
              isPlainObject(condition) && 'within' in condition ? [key] : [],
            )
          : [],
      ),
    ),
  ]
}

type Referrers = Readonly<Record<string, ReferrersEntry>>

export type ReferrerRead = ReferrersEntry & { collection: CollectionSchema }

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

/** `referencedBy` with each collection replaced by its name, e.g. for a cache key. */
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

/** The collections a read depends on, e.g. to tag cached reads. */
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

/** `referencedBy` entries in alias order; throws for one not pointing at `collection`. */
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

/** Expand `paths` with the paths they pass through, deduplicated and sorted; throws for a path the collection cannot expand. */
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

interface ExpandEntry {
  path: string[]
  fields: null
  expand: ExpandEntry[]
}

const expandEntries = (tree: PathTree): ExpandEntry[] =>
  [...tree].map(([segment, below]) => ({
    path: [segment],
    fields: null,
    expand: expandEntries(below),
  }))

export function expandVariables(paths: readonly string[]) {
  const expand = expandEntries(pathTree(paths))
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

export function referencesIn(value: unknown): ExpandedReference[] {
  return (Array.isArray(value) ? value : [value]).filter((entry) =>
    isItemReference(entry),
  )
}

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

export function withReferencedItems<T extends { data: object }>(
  item: T,
  paths: readonly string[],
  itemOf: (reference: ItemReferenceValue) => { data: object } | null,
) {
  return expandTree(item, pathTree(paths), itemOf)
}
