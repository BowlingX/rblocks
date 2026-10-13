import type * as z from 'zod'

import type { CollectionRegistry } from '#schema/collection.js'
import type { CollectionLabel } from '#schema/field-messages.js'
import type { EnumFieldMeta } from '#schema/types.js'

import {
  getFieldMeta,
  getFieldTitle,
  literalValues,
} from '#schema/schema-utils.js'

function fieldSchema(
  collections: CollectionRegistry,
  { collection, field }: CollectionLabel,
) {
  const shape = Object.hasOwn(collections, collection)
    ? collections[collection]!.fields.shape
    : {}
  return Object.hasOwn(shape, field) ? (shape[field] as z.ZodType) : undefined
}

function optionLabel(schema: z.ZodType, option: string) {
  const names = (getFieldMeta(schema) as EnumFieldMeta | undefined)?.enumNames
  const name = names?.[literalValues(schema).map(String).indexOf(option)]
  return typeof name === 'string' ? name : null
}

/** Reads the labels collection query controls copy from collections the editor resolved in its language. */
export function collectionLabelResolver(collections: CollectionRegistry) {
  return (label: CollectionLabel) => {
    const schema = fieldSchema(collections, label)
    if (!schema) return null
    return label.option === undefined
      ? getFieldTitle(schema)
      : optionLabel(schema, label.option)
  }
}
