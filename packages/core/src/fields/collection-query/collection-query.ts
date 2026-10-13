import * as z from 'zod'

import type {
  CollectionFieldKey,
  CollectionSortKey,
  CollectionWhere,
  ExpandedItem,
  ExpandPath,
  ItemResolvePath,
} from '#content/collections/types.js'
import type { CollectionSchema } from '#schema/collection.js'
import type { ZodExternalField } from '#schema/type-utils.js'
import type { EnumFieldMeta } from '#schema/types.js'

import {
  type CollectionField,
  collectionFields,
} from '#cms/collections/collection-fields.js'
import { treeReferenceKeys } from '#content/collections/expand.js'
import { COLLECTION_PAGE_MAX } from '#content/collections/page-reader.js'
import { field } from '#schema/fields/index.js'
import { getFieldMeta, literalValues } from '#schema/schema-utils.js'

import type {
  CollectionQueryData,
  CollectionQueryValue,
  EditableFilterKey,
} from './types.js'

import { reference } from '../reference/reference.js'
import { referenceTarget } from '../reference/targets.js'
import {
  type CollectionListConfig,
  collectionField,
  type CollectionReadOptions,
  countProblem,
  readConfig,
} from './config.js'

const SYSTEM_SORTS: Record<string, string> = {
  $id: 'Creation order',
  $createdAt: 'Created',
  $updatedAt: 'Updated',
  $order: 'Manual order',
  $tree: 'Tree order',
}

export interface CollectionQueryOptions<
  C extends CollectionSchema,
  F extends string,
  E extends string,
  R extends string,
  W extends string,
  S extends string,
> extends CollectionReadOptions<F, E, R> {
  /** Fixed conditions editors do not see; `null` matches items without a value. */
  where?: CollectionWhere<C>
  orderBy?: CollectionSortKey<C>
  direction?: 'asc' | 'desc'
  /** How many items to list, at most 500. Defaults to 10. */
  first?: number
  /** What editors may change: filters on indexed reference, option and boolean fields (a filter on a reference into a tree keeps the items below the chosen one too, unless editors switch that off), the order, the direction and the number of items up to `max`. */
  editable?: {
    where?: readonly W[]
    orderBy?: readonly S[]
    direction?: boolean
    first?: { max: number }
  }
}

function filterControl(
  collection: CollectionSchema,
  column: CollectionField,
  problems: string[],
): z.ZodType | null {
  const schema = collection.fields.shape[column.key] as z.ZodType
  const label = { label: column.label }
  if (column.kind === 'item') {
    const target = referenceTarget(schema)
    return target ? reference(target, label) : null
  }
  if (column.kind === 'boolean') return field.boolean(label).optional()
  const values = literalValues(schema).map(String)
  if (values.length === 0) {
    problems.push(
      `filter "${column.key}" needs a reference, option or boolean field.`,
    )
    return null
  }
  const names = (getFieldMeta(schema) as EnumFieldMeta | undefined)?.enumNames
  return field
    .enum({
      ...label,
      options: values.map((value, index) => ({
        value,
        label: names?.[index] ?? value,
      })),
    })
    .nullable()
    .optional()
}

function whereControl(
  collection: CollectionSchema,
  columns: readonly CollectionField[],
  config: CollectionListConfig,
  problems: string[],
) {
  const controls = config.editable.where.flatMap((key) => {
    const column = columns.find((candidate) => candidate.key === key)
    if (config.where && key in config.where) {
      problems.push(`filter "${key}" is also fixed in where.`)
    }
    if (!column?.indexed) {
      problems.push(`filter "${key}" is not an indexed field.`)
      return []
    }
    const control = filterControl(collection, column, problems)
    return control ? [[key, control] as const] : []
  })
  return field
    .object(Object.fromEntries(controls), { label: 'Filters' })
    .default({})
}

/** A switch per filter on a tree that keeps the items below the chosen one too, on unless editors switch it off. */
function withinControl(
  columns: readonly CollectionField[],
  keys: readonly string[],
) {
  return field
    .object(
      Object.fromEntries(
        keys.map((key) => [
          key,
          field
            .boolean({
              label: columns.find((column) => column.key === key)?.label ?? key,
            })
            .default(true),
        ]),
      ),
      { label: 'Include items below' },
    )
    .prefault({})
}

function orderControl(
  collection: CollectionSchema,
  columns: readonly CollectionField[],
  config: CollectionListConfig,
  problems: string[],
) {
  const labels = new Map(
    columns
      .filter(({ sortable }) => sortable)
      .map(({ key, label }) => [key, label]),
  )
  const label = (key: string) =>
    (key === '$order' && !collection.sortable) ||
    (key === '$tree' && !collection.parentField)
      ? undefined
      : (SYSTEM_SORTS[key] ?? labels.get(key))
  for (const key of [config.orderBy ?? '$id', ...config.editable.orderBy]) {
    if (!label(key)) problems.push(`order "${key}" is not a sortable field.`)
  }
  return field
    .enum({
      label: 'Order',
      options: config.editable.orderBy.map((value) => ({
        value,
        label: label(value) ?? value,
      })),
    })
    .optional()
}

function storedSchema(
  collection: CollectionSchema,
  config: CollectionListConfig,
  problems: string[],
) {
  const columns = collectionFields(collection)
  const { editable } = config
  const shape: Record<string, z.ZodType> = {}
  if (editable.where.length > 0) {
    shape['where'] = whereControl(collection, columns, config, problems)
  }
  const trees = treeReferenceKeys(collection, editable.where)
  if (trees.length > 0) shape['within'] = withinControl(columns, trees)
  const order = orderControl(collection, columns, config, problems)
  if (editable.orderBy.length > 0) shape['orderBy'] = order
  if (editable.direction) {
    shape['direction'] = field
      .enum({
        label: 'Direction',
        options: [
          { value: 'asc', label: 'Ascending' },
          { value: 'desc', label: 'Descending' },
        ],
      })
      .optional()
  }
  if (editable.firstMax !== null) {
    shape['first'] = field
      .number({ label: 'Number of items' })
      .int()
      .min(1)
      .max(editable.firstMax)
      .optional()
  }
  return z.object(shape).default({})
}

/**
 * A list of a collection's live items as a component prop, for example the
 * newest posts of a category. The query is fixed by the developer except for
 * what `editable` hands to editors; the component receives one page of items,
 * read and expanded in one request, with `resolve` fields shaped like props.
 */
export function collectionQuery<
  C extends CollectionSchema,
  const F extends CollectionFieldKey<C> = CollectionFieldKey<C>,
  const E extends ExpandPath<C, F> = never,
  const R extends ItemResolvePath<C, ExpandedItem<C, F, E>> = never,
  const W extends EditableFilterKey<C> = never,
  const S extends CollectionSortKey<C> = never,
>(collection: C, options: CollectionQueryOptions<C, F, E, R, W, S> = {}) {
  const problems: string[] = []
  const editable = options.editable ?? {}
  const config: CollectionListConfig = {
    kind: 'query',
    ...readConfig(collection, options, problems),
    where: options.where ? { ...options.where } : null,
    orderBy: options.orderBy ?? null,
    direction: options.direction ?? 'asc',
    first: options.first ?? 10,
    editable: {
      where: [...(editable.where ?? [])].toSorted(),
      orderBy: [...(editable.orderBy ?? [])].toSorted(),
      direction: editable.direction ?? false,
      firstMax: editable.first?.max ?? null,
    },
  }
  countProblem(problems, 'first', config.first, COLLECTION_PAGE_MAX)
  countProblem(
    problems,
    'editable.first.max',
    config.editable.firstMax ?? 1,
    COLLECTION_PAGE_MAX,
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
