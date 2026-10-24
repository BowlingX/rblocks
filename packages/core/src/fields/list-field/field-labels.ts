import type * as z from 'zod'

import type { CollectionRegistry } from '#schema/collection.js'
import type { DocumentTypeRegistry } from '#schema/document.js'
import type { SchemaFieldLabel } from '#schema/field-messages.js'
import type { EnumFieldMeta } from '#schema/types.js'

import { getFieldMeta } from '#schema/field-meta.js'
import { getFieldTitle, literalValues } from '#schema/unwrap.js'
import { ownValue } from '#utils/own-value.js'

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
  const schema = ownValue(shape, field) as z.ZodType | undefined
  if (!schema) return null
  return option === undefined
    ? getFieldTitle(schema)
    : optionLabel(schema, option)
}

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
        ownValue(collections, label.collection)?.fields.shape,
        label.field,
        label.option,
      )
    }
    const documentType = ownValue(documentTypes, label.documentType)
    if (label.field === undefined) return documentType?.displayLabel ?? null
    return fieldText(documentType?.meta.shape, label.field, label.option)
  }
}
