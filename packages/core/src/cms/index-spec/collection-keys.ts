import type { ContentIndexSpec } from '#cms/index-spec/schema.js'
import type { CollectionSchema } from '#schema/collection.js'

import { deletesSubtrees } from '#cms/collections/delete-rules.js'
import { referenceKeys } from '#fields/reference/targets.js'

type CollectionSpec = ContentIndexSpec['collections'][string]

export interface IndexedKey {
  /** Dot-separated for nested fields. */
  key: string
  /** `uuid` keys hold item ids of a reference field. */
  kind: CollectionSpec['values'][number]['kind']
  unique?: true
  /** A list field; it matches when one of its values fits. */
  multiple?: true
  /** A reference into a tree collection; also takes `{ "within": <ids> }`. */
  within?: true
}

/** A field of another or the same collection whose references to a deleted item are removed. */
export interface RemovedReference {
  collection: string
  field: string
}

/** What the backend's index of a collection lets clients filter, sort, match and delete by. */
export interface CollectionKeys {
  indexed: IndexedKey[]
  /** The `where` keys the backend keeps for every item of the collection. */
  systemKeys: string[]
  /** Single-valued indexed fields other than booleans, then the system sort keys. */
  sortKeys: string[]
  /** The unique fields an import matches stored items by. */
  upsertKeys: string[]
  removedOnDelete: RemovedReference[]
  /** Whether deleting a tree item takes the items below it along. */
  deletesSubtree: boolean
}

interface SystemKey {
  key: string
  use: 'where' | 'sort' | 'both'
  when?: (spec: CollectionSpec) => boolean
}

const isTree = (spec: CollectionSpec) => spec.parentField !== undefined

const SYSTEM_KEYS: readonly SystemKey[] = [
  { key: '$id', use: 'both' },
  { key: '$createdAt', use: 'both' },
  { key: '$updatedAt', use: 'both' },
  { key: '$publishedAt', use: 'both', when: (spec) => spec.publishable },
  { key: '$status', use: 'where', when: (spec) => spec.publishable },
  { key: '$within', use: 'where', when: isTree },
  { key: '$notWithin', use: 'where', when: isTree },
  {
    key: '$slugPath',
    use: 'where',
    when: (spec) => spec.slugField !== undefined,
  },
  { key: '$order', use: 'sort', when: (spec) => spec.sortable },
  { key: '$tree', use: 'sort', when: isTree },
]

const systemKeysOf = (spec: CollectionSpec, use: 'where' | 'sort') =>
  SYSTEM_KEYS.filter(
    (system) =>
      (system.use === use || system.use === 'both') &&
      (system.when?.(spec) ?? true),
  ).map((system) => system.key)

/** The reference keys of `collection` whose items belong to a tree collection, itself included. */
function treeReferenceKeys(collection: CollectionSchema) {
  const keys = new Set<string>()
  for (const [key, reference] of referenceKeys(collection.fields)) {
    const target =
      reference?.target === collection.name ? collection : reference?.target
    if (typeof target === 'object' && target.parentField !== undefined) {
      keys.add(key)
    }
  }
  return keys
}

const indexedKeys = (spec: CollectionSpec, treeKeys: ReadonlySet<string>) =>
  spec.values.map(({ key, kind, unique, multiple }): IndexedKey => ({
    key,
    kind,
    ...(unique ? { unique: true } : {}),
    ...(multiple ? { multiple: true } : {}),
    ...(treeKeys.has(key) ? { within: true } : {}),
  }))

const removedOnDelete = (spec: ContentIndexSpec, name: string) =>
  Object.entries(spec.collections).flatMap(([collection, owner]) =>
    (owner.deleteRules ?? [])
      .filter((rule) => rule.target === name)
      .map((rule) => ({ collection, field: rule.field })),
  )

/** The keys of `collection` in `spec`, the index spec the backend syncs; undefined for a collection it leaves out. */
export function describeCollectionKeys(
  collection: CollectionSchema,
  spec: ContentIndexSpec,
): CollectionKeys | undefined {
  const own = spec.collections[collection.name]
  if (!own) return undefined
  const indexed = indexedKeys(own, treeReferenceKeys(collection))
  return {
    indexed,
    systemKeys: systemKeysOf(own, 'where'),
    sortKeys: [
      ...indexed
        .filter((entry) => !entry.multiple && entry.kind !== 'boolean')
        .map((entry) => entry.key),
      ...systemKeysOf(own, 'sort'),
    ],
    upsertKeys: indexed
      .filter((entry) => entry.unique)
      .map((entry) => entry.key),
    removedOnDelete: removedOnDelete(spec, collection.name),
    deletesSubtree: deletesSubtrees(collection),
  }
}
