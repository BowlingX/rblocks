import type {
  CollectionRegistry,
  DocumentTypeRegistry,
} from '@rblocks/core/schema'
import type * as z from 'zod'

import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import type { SchemaRef } from '#protocol'

import { BridgeError } from '#transport'

/** The schemas a site defines for values outside an open document. */
export interface SiteSchemas {
  collections?: CollectionRegistry | undefined
  documentTypes?: DocumentTypeRegistry | undefined
  /** The site's own asset metadata. */
  assetMetadataSchema?: z.ZodType | undefined
}

/** The fields of a value a form edits outside an open document. */
export interface ValueSchema {
  fields: z.ZodType
  /** What a new value starts with. */
  defaults: (() => Record<string, unknown>) | undefined
  /** The backend stores the parsed value, with the fields' transforms applied. */
  storesParsed: boolean
}

function notFound(message: string) {
  return new BridgeError({ code: 'not_found', message })
}

/** The collection `name` in `collections`; fails with `not_found` for one the site lacks. */
export function collectionNamed(
  collections: CollectionRegistry | undefined,
  name: string,
) {
  const collection = collections && ownValue(collections, name)
  if (!collection) throw notFound(`No collection ${name}`)
  return collection
}

/** The schema `ref` names; fails with `not_found` for one the site lacks. */
export function valueSchemaOf(
  { collections, documentTypes, assetMetadataSchema }: SiteSchemas,
  ref: SchemaRef,
): ValueSchema {
  switch (ref.kind) {
    case 'collection': {
      const { fields, defaultValues } = collectionNamed(
        collections,
        ref.collection,
      )
      return { fields, defaults: defaultValues, storesParsed: true }
    }
    case 'documentType': {
      const type = ownValue(documentTypes, ref.type)
      if (!type) throw notFound(`No document type ${ref.type}`)
      return {
        fields: type.meta,
        defaults: type.defaultMeta,
        storesParsed: false,
      }
    }
    case 'assetMetadata': {
      if (!assetMetadataSchema) throw notFound('No asset metadata')
      return {
        fields: assetMetadataSchema,
        defaults: undefined,
        storesParsed: false,
      }
    }
  }
}
