import { isPlainObject } from 'es-toolkit'

import type { CollectionSchema } from '#schema/collection.js'

import { classifyField } from '#cms/index-spec/classify.js'
import { collectFieldPaths } from '#schema/field-paths.js'

import { type ExpandNode, type ExpandRead, expandPlan } from './expand.js'
import { referencesAt } from './field-keys.js'

interface TaggedItem {
  id: string
  data: object
  tree?: { ids: readonly string[] } | null
}

const identifyingKeyCache = new WeakMap<CollectionSchema, ReadonlySet<string>>()

function identifyingKeys(collection: CollectionSchema) {
  const cached = identifyingKeyCache.get(collection)
  if (cached) return cached
  const unique = collectFieldPaths(collection.fields, classifyField)
    .filter(
      (field) =>
        field.markers.index === 'unique' && !field.visit.path.includes('*'),
    )
    .map((field) => field.visit.path.join('.'))
  const keys = new Set([
    '$id',
    ...(collection.slugField ? ['$slugPath'] : []),
    ...unique,
  ])
  identifyingKeyCache.set(collection, keys)
  return keys
}

/** Whether `read` names one item: `where` holds only `$id`, `$slugPath` or a unique field, as a string or `{ eq }`, and there is no search. */
export function identifiesItem(
  collection: CollectionSchema,
  read: { where?: object | null; search?: string },
) {
  if (read.search || !isPlainObject(read.where)) return false
  const [entry, ...rest] = Object.entries(read.where)
  if (!entry || rest.length > 0 || !identifyingKeys(collection).has(entry[0])) {
    return false
  }
  const condition: unknown = entry[1]
  const value =
    isPlainObject(condition) && Object.keys(condition).length === 1
      ? condition['eq']
      : condition
  return typeof value === 'string'
}

function* treeIds(item: TaggedItem): Generator<string> {
  yield item.id
  yield* item.tree?.ids ?? []
}

function* expandedIds(
  nodes: readonly ExpandNode[],
  data: unknown,
): Generator<string> {
  for (const node of nodes) {
    for (const reference of referencesAt(data, node.segments)) {
      yield reference.id
      const item = reference.item as TaggedItem | null | undefined
      if (item) {
        yield* treeIds(item)
        yield* expandedIds(node.children, item.data)
      }
    }
  }
}

/** The items whose change alters a read of `items`: each item with the items above it in its tree, and every item its `expand` references point at, found or not, with theirs. */
export function itemTagIds(
  collection: CollectionSchema,
  items: readonly TaggedItem[],
  expand: readonly ExpandRead[],
) {
  const plan = expandPlan(collection, expand)
  return [
    ...new Set(
      items.flatMap((item) => [
        ...treeIds(item),
        ...expandedIds(plan, item.data),
      ]),
    ),
  ]
}
