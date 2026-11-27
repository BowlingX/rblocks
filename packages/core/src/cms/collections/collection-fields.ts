import type * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'
import type { CustomControlMeta } from '#schema/types.js'

import { classifyField } from '#cms/index-spec/classify.js'
import { REFERENCE_CONTROLS } from '#fields/reference-controls.js'
import { referenceTarget } from '#fields/reference/targets.js'
import { getFieldMeta } from '#schema/field-meta.js'
import { collectFieldPaths } from '#schema/field-paths.js'
import { getFieldTitle } from '#schema/unwrap.js'

const SCALAR_KINDS = ['text', 'number', 'boolean', 'time'] as const

export type CollectionFieldKind =
  | (typeof SCALAR_KINDS)[number]
  | 'asset'
  | 'item'
  | 'link'

const HIDDEN_WIDGETS = new Set<unknown>(['password', 'hidden'])

type ColumnMeta = { widget?: string; control?: CustomControlMeta }

const isScalarKind = (value: string): value is (typeof SCALAR_KINDS)[number] =>
  (SCALAR_KINDS as readonly string[]).includes(value)

export interface CollectionField {
  key: string
  label: string
  kind: CollectionFieldKind
  /** Marked `index`, so the backend filters by it. */
  indexed: boolean
  /** Indexed and single-valued, so the backend sorts by it. */
  sortable: boolean
  /** A list of assets, links or items. */
  multiple: boolean
  /** The collection an item field references. */
  collection?: string
}

function columnKind(
  value: string,
  list: boolean,
  meta: ColumnMeta | undefined,
): Pick<CollectionField, 'kind' | 'multiple'> | null {
  const reference = meta?.control && REFERENCE_CONTROLS.get(meta.control.name)
  if (reference) return reference
  if (!isScalarKind(value) || list || HIDDEN_WIDGETS.has(meta?.widget)) {
    return null
  }
  return { kind: value, multiple: false }
}

function targetName(schema: z.ZodType) {
  const target = referenceTarget(schema)
  return typeof target === 'object' ? target.name : target
}

/** The top-level fields of an object schema a list can show as columns: single values, assets and references. */
export function schemaFields(schema: z.ZodObject) {
  return collectFieldPaths(schema, classifyField).flatMap(
    ({ visit, value, segments, markers }): CollectionField[] => {
      const [key] = visit.path
      if (key === undefined || visit.path.length > 1) return []
      const meta = getFieldMeta(visit.schema) as ColumnMeta | undefined
      const column = columnKind(value, segments.includes('*'), meta)
      if (!column) return []
      const { kind } = column
      const collection = kind === 'item' ? targetName(visit.schema) : undefined
      return [
        {
          key,
          label: getFieldTitle(visit.schema) ?? key,
          ...column,
          indexed: Boolean(markers.index),
          sortable:
            Boolean(markers.index) && isScalarKind(kind) && kind !== 'boolean',
          ...(collection !== undefined && { collection }),
        },
      ]
    },
  )
}

export const collectionFields = (collection: CollectionSchema) =>
  schemaFields(collection.fields)

/** The fields a collection's grid shows beside its title: the first asset field leads, a tree nests by its parent. */
export function gridFields(
  collection: { titleField: string; parentField?: string },
  fields: readonly CollectionField[],
  tree: boolean,
) {
  const shown = fields.filter(
    (field) =>
      field.key !== collection.titleField &&
      !(tree && field.key === collection.parentField),
  )
  const image = shown.find((field) => field.kind === 'asset')
  return { image, rest: shown.filter((field) => field !== image) }
}
