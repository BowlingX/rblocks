import * as z from 'zod'

import type {
  CollectionFieldKey,
  CollectionSortKey,
  CollectionWhere,
  ExpandedItem,
  ExpandEntry,
  ItemResolvePath,
} from '#content/collections/types.js'
import type { CollectionSchema } from '#schema/collection.js'
import type { ZodExternalField } from '#schema/type-utils.js'

import {
  type ExpandInput,
  treeReferenceKeys,
} from '#content/collections/expand.js'

import type { LabelKey } from '../list-field/labels.js'
import type {
  CollectionQueryData,
  CollectionQueryValue,
  EditableFilterKey,
} from './types.js'

import {
  filterSizeProblems,
  listControls,
  listFieldsOf,
  systemSortLabel,
} from '../list-field/controls.js'
import { listOrder, sortedKeys } from '../list-field/field.js'
import {
  type CollectionListConfig,
  collectionField,
  type CollectionReadOptions,
  readConfig,
} from './config.js'

const SYSTEM_SORTS = new Map<string, LabelKey>([
  ['$id', 'sortCreation'],
  ['$createdAt', 'sortCreated'],
  ['$updatedAt', 'sortUpdated'],
  ['$publishedAt', 'sortPublished'],
  ['$order', 'sortManual'],
  ['$tree', 'sortTree'],
])

const listFields = (collection: CollectionSchema) =>
  listFieldsOf(collection.fields, { collection: collection.name }, (keys) =>
    treeReferenceKeys(collection, keys),
  )

export interface CollectionQueryOptions<
  C extends CollectionSchema,
  F extends string,
  E extends ExpandInput,
  R extends string,
  W extends string,
  S extends string,
> extends CollectionReadOptions<F, E, R> {
  /** Fixed conditions editors do not see; `null` matches items without a value. */
  where?: CollectionWhere<C>
  orderBy?: CollectionSortKey<C>
  direction?: 'asc' | 'desc'
  /** At most 500. Defaults to 10. */
  first?: number
  /** What editors may change: filters on indexed reference, option and boolean fields, order, direction and count up to `max`. */
  editable?: {
    where?: readonly W[]
    orderBy?: readonly S[]
    direction?: boolean
    first?: { max: number }
  }
}

const unavailableSort = (collection: CollectionSchema, key: string) =>
  (key === '$order' && !collection.sortable) ||
  (key === '$tree' && !collection.parentField) ||
  (key === '$publishedAt' && !collection.publishable)

function storedSchema(
  collection: CollectionSchema,
  config: CollectionListConfig,
  problems: string[],
) {
  const shape = listControls(
    listFields(collection),
    config.editable,
    { where: config.where, orderBy: config.orderBy ?? '$id' },
    (key) =>
      unavailableSort(collection, key)
        ? null
        : systemSortLabel(SYSTEM_SORTS, key),
    problems,
  )
  return z.object(shape).default({})
}

/** One page of a collection's live items as a component prop, e.g. a category's newest posts; editors change only what `editable` allows. */
export function collectionQuery<
  C extends CollectionSchema,
  const F extends CollectionFieldKey<C> = CollectionFieldKey<C>,
  const E extends ExpandEntry<C, F> = never,
  const R extends ItemResolvePath<C, ExpandedItem<C, F, E>> = never,
  const W extends EditableFilterKey<C> = never,
  const S extends CollectionSortKey<C> = never,
>(collection: C, options: CollectionQueryOptions<C, F, E, R, W, S> = {}) {
  const problems: string[] = []
  const editable = options.editable ?? {}
  const read = readConfig(collection, options, problems)
  const order = listOrder(options, problems)
  const config: CollectionListConfig = {
    kind: 'query',
    ...read,
    ...order,
    editable: {
      where: sortedKeys(editable.where),
      orderBy: sortedKeys(editable.orderBy),
      ...order.editable,
    },
  }
  problems.push(
    ...filterSizeProblems(config.where, config.editable.where.length),
  )
  const stored = storedSchema(collection, config, problems)
  return collectionField(
    collection,
    stored,
    config,
    options,
    problems,
  ) as unknown as z.ZodType<CollectionQueryValue<C, W, S>> &
    ZodExternalField<
      CollectionQueryData<C, F, E, R>,
      CollectionQueryValue<C, W, S> & { after?: string | null }
    >
}
