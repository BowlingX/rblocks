import { isPlainObject, mapValues } from 'es-toolkit'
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
import type { EnumFieldMeta } from '#schema/types.js'

import {
  type CollectionField,
  collectionFields,
} from '#cms/collections/collection-fields.js'
import {
  type ExpandInput,
  treeReferenceKeys,
} from '#content/collections/expand.js'
import { COLLECTION_PAGE_MAX } from '#content/collections/page-max.js'
import { field } from '#schema/fields/index.js'
import { getFieldMeta, literalValues } from '#schema/schema-utils.js'

import type {
  CollectionQueryData,
  CollectionQueryValue,
  EditableFilterKey,
} from './types.js'

import { reference } from '../reference/reference.js'
import { referenceTarget } from '../reference/targets.js'
import { DEFAULT_LABELS, messages } from './collection-query.lang.js'
import {
  type CollectionListConfig,
  collectionField,
  type CollectionReadOptions,
  coreLabel,
  countProblem,
  type LabelKey,
  labelled,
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

const DIRECTIONS = {
  asc: 'ascending',
  desc: 'descending',
} as const satisfies Record<string, LabelKey>

const fieldLabel = (
  collection: CollectionSchema,
  columns: readonly CollectionField[],
  key: string,
) => ({
  label: columns.find((column) => column.key === key)?.label ?? key,
  source: { collection: collection.name, field: key },
})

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

function enumFilter(
  collection: CollectionSchema,
  columns: readonly CollectionField[],
  key: string,
  values: readonly string[],
) {
  const schema = collection.fields.shape[key] as z.ZodType
  const names = (getFieldMeta(schema) as EnumFieldMeta | undefined)?.enumNames
  return labelled(
    fieldLabel(collection, columns, key),
    (meta) =>
      field
        .enum({
          ...meta,
          options: values.map((value, index) => ({
            value,
            label: names?.[index] ?? value,
          })),
        })
        .nullable()
        .optional(),
    Object.fromEntries(
      values.map((option) => [
        option,
        { collection: collection.name, field: key, option },
      ]),
    ),
  )
}

function filterControl(
  collection: CollectionSchema,
  columns: readonly CollectionField[],
  column: CollectionField,
  problems: string[],
): z.ZodType | null {
  const schema = collection.fields.shape[column.key] as z.ZodType
  const label = fieldLabel(collection, columns, column.key)
  if (column.kind === 'item') {
    const target = referenceTarget(schema)
    return target
      ? labelled(label, (meta) =>
          reference(target, { ...meta, multiple: true, maxItems: 50 }),
        )
      : null
  }
  if (column.kind === 'boolean') {
    return labelled(label, (meta) => field.boolean(meta).optional())
  }
  const values = literalValues(schema).map(String)
  if (values.length > 0)
    return enumFilter(collection, columns, column.key, values)
  problems.push(
    `filter "${column.key}" needs a reference, option or boolean field.`,
  )
  return null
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
    const control = filterControl(collection, columns, column, problems)
    return control ? [[key, control] as const] : []
  })
  return labelled(coreLabel('filters'), (meta) =>
    field.object(Object.fromEntries(controls), meta).default({}),
  )
}

function withinControl(
  collection: CollectionSchema,
  columns: readonly CollectionField[],
  keys: readonly string[],
) {
  const toggles = keys.map((key) => [
    key,
    labelled(fieldLabel(collection, columns, key), (meta) =>
      field.boolean(meta).default(true),
    ),
  ])
  return labelled(coreLabel('includeBelow'), (meta) =>
    field.object(Object.fromEntries(toggles), meta).prefault({}),
  )
}

const unavailableSort = (collection: CollectionSchema, key: string) =>
  (key === '$order' && !collection.sortable) ||
  (key === '$tree' && !collection.parentField) ||
  (key === '$publishedAt' && !collection.publishable)

function sortLabel(collection: CollectionSchema, key: string) {
  const system = SYSTEM_SORTS.get(key)
  return system && !unavailableSort(collection, key)
    ? { label: DEFAULT_LABELS[system], source: messages[system] }
    : null
}

function orderControl(
  collection: CollectionSchema,
  columns: readonly CollectionField[],
  config: CollectionListConfig,
  problems: string[],
) {
  const sortable = new Set(
    columns.flatMap((column) => (column.sortable ? [column.key] : [])),
  )
  const labelOf = (key: string) =>
    sortLabel(collection, key) ??
    (sortable.has(key) ? fieldLabel(collection, columns, key) : null)
  for (const key of [config.orderBy ?? '$id', ...config.editable.orderBy]) {
    if (!labelOf(key)) problems.push(`order "${key}" is not a sortable field.`)
  }
  const options = config.editable.orderBy.map((value) => ({
    value,
    ...(labelOf(value) ?? fieldLabel(collection, columns, value)),
  }))
  return labelled(
    coreLabel('order'),
    (meta) =>
      field
        .enum({
          ...meta,
          options: options.map((option) => ({
            value: option.value,
            label: option.label,
          })),
        })
        .optional(),
    Object.fromEntries(options.map(({ value, source }) => [value, source])),
  )
}

const directionControl = () =>
  labelled(
    coreLabel('direction'),
    (meta) =>
      field
        .enum({
          ...meta,
          options: Object.entries(DIRECTIONS).map(([value, key]) => ({
            value,
            label: DEFAULT_LABELS[key],
          })),
        })
        .optional(),
    mapValues(DIRECTIONS, (key) => messages[key]),
  )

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
  if (trees.length > 0) {
    shape['within'] = withinControl(collection, columns, trees)
  }
  const order = orderControl(collection, columns, config, problems)
  if (editable.orderBy.length > 0) shape['orderBy'] = order
  if (editable.direction) shape['direction'] = directionControl()
  const max = editable.firstMax
  if (max !== null) {
    shape['first'] = labelled(coreLabel('numberOfItems'), (meta) =>
      field.number(meta).int().min(1).max(max).optional(),
    )
  }
  return z.object(shape).default({})
}

function filterSizeProblems({ where, editable }: CollectionListConfig) {
  const fixed = where ?? {}
  const groups = [
    fixed,
    ...(Array.isArray(fixed['$or']) ? fixed['$or'] : []),
    fixed['$not'],
  ].filter((group) => isPlainObject(group))
  const conditions = groups
    .flatMap((group) => Object.keys(group))
    .filter((key) => key !== '$or' && key !== '$not')
  return Object.keys(fixed).length + editable.where.length > 8 ||
    conditions.length + editable.where.length > 16
    ? [
        'where and editable.where take at most 8 conditions per object and 16 in all.',
      ]
    : []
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
  problems.push(...filterSizeProblems(config))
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
