import type * as z from 'zod'

import type { CollectionRegistry } from '#schema/collection.js'
import type { DocumentTypeRegistry } from '#schema/document.js'
import type { SchemaFieldLabel } from '#schema/field-messages.js'
import type { EnumFieldMeta } from '#schema/types.js'

import {
  getFieldMeta,
  getFieldTitle,
  literalValues,
} from '#schema/schema-utils.js'

function optionLabel(schema: z.ZodType, option: string) {
  const names = (getFieldMeta(schema) as EnumFieldMeta | undefined)?.enumNames
  const name = names?.[literalValues(schema).map(String).indexOf(option)]
  return typeof name === 'string' ? name : null
}

function fieldText(
  shape: Readonly<Record<string, unknown>> | undefined,
  field: string,
  option: string | undefined,
) {
  const schema =
    shape && Object.hasOwn(shape, field) ? (shape[field] as z.ZodType) : null
  if (!schema) return null
  return option === undefined
    ? getFieldTitle(schema)
    : optionLabel(schema, option)
}

const entry = <T>(registry: Readonly<Record<string, T>>, key: string) =>
  Object.hasOwn(registry, key) ? registry[key] : undefined

/** Reads the labels generated list controls copy from the collections and document types the editor resolved in its language. */
export function fieldLabelResolver({
  collections,
  documentTypes,
}: {
  collections: CollectionRegistry
  documentTypes: DocumentTypeRegistry
}) {
  return (label: SchemaFieldLabel) => {
    if ('collection' in label) {
      return fieldText(
        entry(collections, label.collection)?.fields.shape,
        label.field,
        label.option,
      )
    }
    const documentType = entry(documentTypes, label.documentType)
    if (label.field === undefined) return documentType?.displayLabel ?? null
    return fieldText(documentType?.meta.shape, label.field, label.option)
  }
}
