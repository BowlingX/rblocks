import type * as z from 'zod'

import type { FieldPathVisit } from '#schema/field-paths.js'
import type { CustomControlMeta, IndexableFieldMeta } from '#schema/types.js'

import { REFERENCE_CONTROLS } from '#fields/reference-controls.js'
import {
  getArrayElementSchema,
  getFieldMeta,
  isPlainStringSchema,
  unwrapZodSchema,
} from '#schema/schema-utils.js'

import type { IndexValueKind } from './schema.js'

interface FieldMetaView extends IndexableFieldMeta {
  widget?: string
  mono?: boolean
  control?: CustomControlMeta
}

export type FieldValue = IndexValueKind | 'richtext' | 'opaque'

export interface ClassifiedField {
  visit: FieldPathVisit
  markers: IndexableFieldMeta
  value: FieldValue
  /** Path to the indexed value: the field path, then `*` for a list and `id` for a reference. */
  segments: readonly string[]
  searchByDefault: boolean
}

interface Classification {
  value: FieldValue
  list?: boolean
  suffix?: readonly string[]
  searchByDefault?: boolean
}

const TEXT_WIDGETS = new Set([undefined, 'text', 'textarea'])
const CONTAINER_TYPES = new Set(['object', 'array', 'union'])

function defOf(schema: z.ZodType) {
  return unwrapZodSchema(schema)._zod.def as {
    type: string
    format?: string
    values?: readonly unknown[]
  }
}

function literalKind(values: readonly unknown[] | undefined) {
  const kind = typeof values?.[0]
  if (kind === 'string') return 'text'
  return kind === 'number' || kind === 'boolean' ? kind : undefined
}

function scalarKind(schema: z.ZodType): IndexValueKind | undefined {
  const def = defOf(schema)
  switch (def.type) {
    case 'string':
      return def.format === 'date' || def.format === 'datetime'
        ? 'time'
        : 'text'
    case 'number':
    case 'boolean':
      return def.type
    case 'enum':
      return 'text'
    case 'literal':
      return literalKind(def.values)
    default:
      return undefined
  }
}

const WIDGET_CLASSIFICATIONS: ReadonlyMap<string | undefined, Classification> =
  new Map([
    ['external', { value: 'opaque' }],
    ['password', { value: 'opaque' }],
    ['richtext', { value: 'richtext', searchByDefault: true }],
  ])

function valueShape(schema: z.ZodType): Classification {
  const element = getArrayElementSchema(schema)
  return {
    value: scalarKind(element ?? schema) ?? 'opaque',
    list: element !== undefined,
  }
}

function byMeta(
  meta: FieldMetaView,
  schema: z.ZodType,
): Classification | undefined {
  const reference = meta.control && REFERENCE_CONTROLS.get(meta.control.name)
  if (reference) {
    return { value: 'uuid', list: reference.multiple, suffix: ['id'] }
  }
  return (
    WIDGET_CLASSIFICATIONS.get(meta.widget) ??
    (meta.control || meta.widget === 'lookup' ? valueShape(schema) : undefined)
  )
}

function bySchema(
  meta: FieldMetaView | undefined,
  schema: z.ZodType,
): Classification | null {
  const kind = scalarKind(schema)
  if (kind) {
    return {
      value: kind,
      searchByDefault:
        isPlainStringSchema(schema) &&
        TEXT_WIDGETS.has(meta?.widget) &&
        !meta?.mono,
    }
  }
  return CONTAINER_TYPES.has(defOf(schema).type) ? null : { value: 'opaque' }
}

/**
 * What a field stores as far as search and indexing go, or `null` for a
 * container to descend into. References index their `id`, externals,
 * passwords and unknown shapes are opaque, richtext and plain text search by default.
 */
export function classifyField(visit: FieldPathVisit): ClassifiedField | null {
  const meta = getFieldMeta(visit.schema) as FieldMetaView | undefined
  const classification =
    (meta && byMeta(meta, visit.schema)) ?? bySchema(meta, visit.schema)
  if (!classification) return null
  const {
    value,
    list = false,
    suffix = [],
    searchByDefault = false,
  } = classification
  return {
    visit,
    markers: { search: meta?.search, index: meta?.index },
    value,
    segments: [...visit.path, ...(list ? ['*'] : []), ...suffix],
    searchByDefault,
  }
}
