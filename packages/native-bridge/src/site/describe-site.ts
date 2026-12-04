import type { ReactNode } from 'react'

import type { CollectionRegistry, CollectionSchema } from '@rblocks/core/schema'
import type * as z from 'zod'

import {
  buildContentIndexSpec,
  type ContentIndexSpec,
  describeCollectionKeys,
} from '@rblocks/core/cms/index-spec'
import {
  type CollectionField,
  collectionFields,
} from '@rblocks/core/internal/cms/collections/collection-fields.js'
import { getFieldMeta } from '@rblocks/core/internal/schema/field-meta.js'
import {
  literalValues,
  unwrappedDef,
} from '@rblocks/core/internal/schema/unwrap.js'
import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import type { NativeMessages } from '#protocol'
import type { ReplyOutput } from '#protocol/catalog.js'

import { graphicOf, labelOf } from '#render'

export type SiteSummary = ReplyOutput<NativeMessages, 'site.describe'>

type CollectionSummary = SiteSummary['collections'][number]

/** Turns an option's label node into what native shows. */
type OptionLabelOf = (node: ReactNode) => ReturnType<typeof labelOf>

export interface SiteSources {
  collections: CollectionRegistry | undefined
  /** The site's own asset metadata. */
  assetMetadata: boolean
  /** The site has a preview route. */
  preview: boolean
  revision: string | null
  locale: string
  /** Renders option labels that are no plain text, in the page's language; English without one. */
  label?: OptionLabelOf
}

const NO_KEYS = {
  indexed: [],
  systemKeys: [],
  sortKeys: [],
  upsertKeys: [],
  deletesSubtree: false,
  removedOnDelete: [],
} as const

function optionalParts({
  description,
  slugField,
  parentField,
}: CollectionSchema) {
  return {
    ...(description && { description }),
    ...(slugField && { slugField }),
    ...(parentField && { parentField }),
  }
}

function flags(collection: CollectionSchema) {
  return {
    publishable: Boolean(collection.publishable),
    publicRead: Boolean(collection.publicRead),
    sortable: Boolean(collection.sortable),
    previewable: collection.previewUrl !== undefined,
  }
}

/** A value a text field takes with its label; a label that renders no text is the value. */
async function optionOf(value: unknown, name: ReactNode, label: OptionLabelOf) {
  const text = name === undefined || name === null ? '' : await label(name)
  return {
    value: String(value),
    label: typeof text === 'string' && text ? text : String(value),
  }
}

/** What a field's schema says beyond its column: a text field's options, a time field's precision. */
async function fieldDetails(
  { kind, key }: CollectionField,
  collection: CollectionSchema,
  label: OptionLabelOf,
) {
  const schema = ownValue(collection.fields.shape, key) as z.ZodType | undefined
  if (!schema) return {}
  if (kind === 'time') {
    const time = unwrappedDef(schema).format === 'date' ? 'date' : 'datetime'
    return { time } as const
  }
  if (kind !== 'text') return {}
  const names =
    (getFieldMeta(schema) as { enumNames?: ReactNode[] } | undefined)
      ?.enumNames ?? []
  const options = await Promise.all(
    literalValues(schema).map((value, index) =>
      optionOf(value, names[index], label),
    ),
  )
  return options.length > 0 ? { options } : {}
}

async function describeCollection(
  collection: CollectionSchema,
  spec: ContentIndexSpec,
  label: OptionLabelOf,
): Promise<CollectionSummary> {
  const {
    indexed,
    systemKeys,
    sortKeys,
    upsertKeys,
    deletesSubtree,
    removedOnDelete,
  } = describeCollectionKeys(collection, spec) ?? NO_KEYS
  const unique = new Set(
    indexed.filter((key) => key.unique).map((key) => key.key),
  )
  return {
    name: collection.name,
    label: collection.label ?? collection.name,
    ...optionalParts(collection),
    icon: collection.icon ? await graphicOf(collection.icon) : null,
    titleField: collection.titleField,
    ...flags(collection),
    fields: await Promise.all(
      collectionFields(collection).map(async (field) =>
        Object.assign(
          field,
          { unique: unique.has(field.key) },
          await fieldDetails(field, collection, label),
        ),
      ),
    ),
    sortKeys: [...sortKeys],
    filterKeys: [...systemKeys],
    upsertKeys: [...upsertKeys],
    deletesSubtree,
    removedOnDelete: [...removedOnDelete],
  }
}

/** What `site.describe` answers: the site's collections with the keys the backend indexes, sorts and matches by. */
export async function describeSite({
  collections = {},
  label = labelOf,
  ...site
}: SiteSources): Promise<SiteSummary> {
  const all = Object.values(collections)
  const spec = buildContentIndexSpec({ collections: all })
  return {
    revision: site.revision,
    locale: site.locale,
    collections: await Promise.all(
      all.map((collection) => describeCollection(collection, spec, label)),
    ),
    assetMetadata: site.assetMetadata,
    preview: site.preview,
  }
}
