import type { CollectionSchema } from '#schema/collection.js'

import { classifyField } from '#cms/index-spec/classify.js'
import { collectFieldPaths } from '#schema/field-paths.js'

import { identifyingRead } from '../identifying-read.js'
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

/** Whether `read` names one item by `$id`, `$slugPath` or a unique field alone, without search. */
export function identifiesItem(
  collection: CollectionSchema,
  read: { where?: object | null; search?: string },
) {
  return (
    !read.search && identifyingRead(read.where, identifyingKeys(collection))
  )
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

/** Ids of the items whose change alters a read of `items`, including tree ancestors and expanded references. */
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
