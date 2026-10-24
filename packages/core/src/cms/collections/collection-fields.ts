import type * as z from 'zod'

import type { CollectionSchema } from '#schema/collection.js'
import type { CustomControlMeta } from '#schema/types.js'

import { classifyField } from '#cms/index-spec/classify.js'
import { REFERENCE_CONTROLS } from '#fields/reference-controls.js'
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
}

function columnKind(
  value: string,
  list: boolean,
  meta: ColumnMeta | undefined,
): CollectionFieldKind | null {
  const reference = meta?.control && REFERENCE_CONTROLS.get(meta.control.name)
  if (reference) return reference.kind
  if (!isScalarKind(value) || list || HIDDEN_WIDGETS.has(meta?.widget)) {
    return null
  }
  return value
}

/** The top-level fields of an object schema a list can show as columns: single values, assets and references. */
export function schemaFields(schema: z.ZodObject) {
  return collectFieldPaths(schema, classifyField).flatMap(
    ({ visit, value, segments, markers }): CollectionField[] => {
      const [key] = visit.path
      if (key === undefined || visit.path.length > 1) return []
      const meta = getFieldMeta(visit.schema) as ColumnMeta | undefined
      const kind = columnKind(value, segments.includes('*'), meta)
      if (!kind) return []
      return [
        {
          key,
          label: getFieldTitle(visit.schema) ?? key,
          kind,
          indexed: Boolean(markers.index),
          sortable:
            Boolean(markers.index) && isScalarKind(kind) && kind !== 'boolean',
        },
      ]
    },
  )
}

export const collectionFields = (collection: CollectionSchema) =>
  schemaFields(collection.fields)
