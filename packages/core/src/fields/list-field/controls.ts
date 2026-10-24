import type * as z from 'zod'

import { mapValues } from 'es-toolkit'

import type { FieldLabelSource } from '#schema/field-messages.js'
import type { EnumFieldMeta } from '#schema/types.js'

import {
  type CollectionField,
  schemaFields,
} from '#cms/collections/collection-fields.js'
import { whereGroups } from '#content/collections/expand.js'
import { getFieldMeta } from '#schema/field-meta.js'
import { field } from '#schema/fields/index.js'
import { literalValues } from '#schema/unwrap.js'

import { reference } from '../reference/reference.js'
import { referenceTarget } from '../reference/targets.js'
import {
  type ControlLabel,
  coreLabel,
  type LabelKey,
  labelled,
} from './labels.js'
import { DEFAULT_LABELS, messages } from './list-field.lang.js'

/** The fields of a collection or of a document type's meta that list controls filter and order by. */
export interface ListFields {
  shape: Readonly<Record<string, z.ZodType>>
  columns: readonly CollectionField[]
  /** Where a form takes the label of field `key`, or of one of its options. */
  source: (key: string, option?: string) => FieldLabelSource
  /** The keys among `keys` that reference items of a tree collection. */
  treeKeys: (keys: readonly string[]) => string[]
}

/** The list fields of an object schema whose labels come from `owner`, a collection or a document type. */
export const listFieldsOf = (
  schema: z.ZodObject,
  owner: { collection: string } | { documentType: string },
  treeKeys: ListFields['treeKeys'],
): ListFields => ({
  shape: schema.shape as Record<string, z.ZodType>,
  columns: schemaFields(schema),
  source: (key, option) =>
    ({
      ...owner,
      field: key,
      ...(option !== undefined && { option }),
    }) as FieldLabelSource,
  treeKeys,
})

const DIRECTIONS = {
  asc: 'ascending',
  desc: 'descending',
} as const satisfies Record<string, LabelKey>

const fieldLabel = (fields: ListFields, key: string) => ({
  label: fields.columns.find((column) => column.key === key)?.label ?? key,
  source: fields.source(key),
})

export function systemSortLabel(
  sorts: ReadonlyMap<string, LabelKey>,
  key: string,
) {
  const system = sorts.get(key)
  return system
    ? { label: DEFAULT_LABELS[system], source: messages[system] }
    : null
}

function enumFilter(
  fields: ListFields,
  key: string,
  values: readonly string[],
) {
  const names = (getFieldMeta(fields.shape[key]!) as EnumFieldMeta | undefined)
    ?.enumNames
  return labelled(
    fieldLabel(fields, key),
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
      values.map((option) => [option, fields.source(key, option)]),
    ),
  )
}

function filterControl(
  fields: ListFields,
  column: CollectionField,
  problems: string[],
): z.ZodType | null {
  const schema = fields.shape[column.key]!
  const label = fieldLabel(fields, column.key)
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
  if (values.length > 0) return enumFilter(fields, column.key, values)
  problems.push(
    `filter "${column.key}" needs a reference, option or boolean field.`,
  )
  return null
}

/** Filter controls for the indexed fields `keys`, which `fixed` must not also set. */
function whereControl(
  fields: ListFields,
  keys: readonly string[],
  fixed: object | null,
  problems: string[],
) {
  const controls = keys.flatMap((key) => {
    const column = fields.columns.find((candidate) => candidate.key === key)
    if (fixed && Object.hasOwn(fixed, key)) {
      problems.push(`filter "${key}" is also fixed in where.`)
    }
    if (!column?.indexed) {
      problems.push(`filter "${key}" is not an indexed field.`)
      return []
    }
    const control = filterControl(fields, column, problems)
    return control ? [[key, control] as const] : []
  })
  return labelled(coreLabel('filters'), (meta) =>
    field.object(Object.fromEntries(controls), meta).default({}),
  )
}

function withinControl(fields: ListFields, keys: readonly string[]) {
  const toggles = keys.map((key) => [
    key,
    labelled(fieldLabel(fields, key), (meta) =>
      field.boolean(meta).default(true),
    ),
  ])
  return labelled(coreLabel('includeBelow'), (meta) =>
    field.object(Object.fromEntries(toggles), meta).prefault({}),
  )
}

/** The order picker over `keys`; problems for a fixed or offered order that is neither a system order nor a sortable field. */
function orderControl(
  fields: ListFields,
  systemLabel: (key: string) => ControlLabel | null,
  { fixed, keys }: { fixed: string; keys: readonly string[] },
  problems: string[],
) {
  const sortable = new Set(
    fields.columns.flatMap((column) => (column.sortable ? [column.key] : [])),
  )
  const labelOf = (key: string) =>
    systemLabel(key) ?? (sortable.has(key) ? fieldLabel(fields, key) : null)
  for (const key of [fixed, ...keys]) {
    if (!labelOf(key)) problems.push(`order "${key}" is not a sortable field.`)
  }
  const options = keys.map((value) => ({
    value,
    ...(labelOf(value) ?? fieldLabel(fields, value)),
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

const firstControl = (max: number) =>
  labelled(coreLabel('numberOfItems'), (meta) =>
    field.number(meta).int().min(1).max(max).optional(),
  )

/** The controls of what a list field lets editors change: filters on indexed fields, subtree toggles for tree references, order, direction and count. */
export function listControls(
  fields: ListFields,
  editable: {
    where: readonly string[]
    orderBy: readonly string[]
    direction: boolean
    firstMax: number | null
  },
  fixed: { where: object | null; orderBy: string },
  systemLabel: (key: string) => ControlLabel | null,
  problems: string[],
) {
  const shape: Record<string, z.ZodType> = {}
  if (editable.where.length > 0) {
    shape['where'] = whereControl(fields, editable.where, fixed.where, problems)
  }
  const trees = fields.treeKeys(editable.where)
  if (trees.length > 0) shape['within'] = withinControl(fields, trees)
  const order = orderControl(
    fields,
    systemLabel,
    { fixed: fixed.orderBy, keys: editable.orderBy },
    problems,
  )
  if (editable.orderBy.length > 0) shape['orderBy'] = order
  if (editable.direction) shape['direction'] = directionControl()
  if (editable.firstMax !== null) {
    shape['first'] = firstControl(editable.firstMax)
  }
  return shape
}

/** Problems for more than 8 conditions per object or 16 in all between the fixed `where` and the editable filters. */
export function filterSizeProblems(
  fixed: Record<string, unknown> | null,
  editable: number,
) {
  const groups = whereGroups(fixed)
  const conditions = groups
    .flatMap((group) => Object.keys(group))
    .filter((key) => key !== '$or' && key !== '$not')
  return Object.keys(fixed ?? {}).length + editable > 8 ||
    groups.slice(1).some((group) => Object.keys(group).length > 8) ||
    conditions.length + editable > 16
    ? [
        'where and editable.where take at most 8 conditions per object and 16 in all.',
      ]
    : []
}
