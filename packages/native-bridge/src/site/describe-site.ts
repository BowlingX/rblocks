import type { CollectionRegistry, CollectionSchema } from '@rblocks/core/schema'

import {
  buildContentIndexSpec,
  type ContentIndexSpec,
  describeCollectionKeys,
} from '@rblocks/core/cms/index-spec'
import { collectionFields } from '@rblocks/core/internal/cms/collections/collection-fields.js'

import type { NativeMessages } from '#protocol'
import type { ReplyOutput } from '#protocol/catalog.js'

import { graphicOf } from '#render'

export type SiteSummary = ReplyOutput<NativeMessages, 'site.describe'>

type CollectionSummary = SiteSummary['collections'][number]

export interface SiteSources {
  collections: CollectionRegistry | undefined
  /** The site's own asset metadata. */
  assetMetadata: boolean
  /** The site has a preview route. */
  preview: boolean
  revision: string | null
  locale: string
}

const NO_KEYS = {
  indexed: [],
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

async function describeCollection(
  collection: CollectionSchema,
  spec: ContentIndexSpec,
): Promise<CollectionSummary> {
  const { indexed, sortKeys, upsertKeys, deletesSubtree, removedOnDelete } =
    describeCollectionKeys(collection, spec) ?? NO_KEYS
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
    fields: collectionFields(collection).map((field) =>
      Object.assign(field, { unique: unique.has(field.key) }),
    ),
    sortKeys: [...sortKeys],
    upsertKeys: [...upsertKeys],
    deletesSubtree,
    removedOnDelete: [...removedOnDelete],
  }
}

/** What `site.describe` answers: the site's collections with the keys the backend indexes, sorts and matches by. */
export async function describeSite({
  collections = {},
  ...site
}: SiteSources): Promise<SiteSummary> {
  const all = Object.values(collections)
  const spec = buildContentIndexSpec({ collections: all })
  return {
    revision: site.revision,
    locale: site.locale,
    collections: await Promise.all(
      all.map((collection) => describeCollection(collection, spec)),
    ),
    assetMetadata: site.assetMetadata,
    preview: site.preview,
  }
}
