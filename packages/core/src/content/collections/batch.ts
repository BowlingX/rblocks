import type {
  CollectionRegistry,
  CollectionSchema,
} from '#schema/collection.js'

import type { Page } from '../page.js'
import type { CollectionItem } from './types.js'

import { readGrouped } from '../batch.js'
import { type ContentSource, contentRequest } from '../source.js'
import { createCollectionClient } from './client.js'
import {
  type ExpandInput,
  type ExpandRead,
  expandPaths,
  expandVariables,
} from './expand.js'
import { ContentCollectionItemsBatchQuery } from './operations.js'
import {
  type CollectionClientOptions,
  createPageReader,
  type PageArgs,
  pageVariables,
} from './page-reader.js'

/** One read of a batch: a collection name and its `find` arguments. */
export interface CollectionQuery extends Omit<PageArgs, 'expand'> {
  collection: string
  where?: Record<string, unknown>
  expand?: readonly ExpandInput[]
}

type ItemsPage = Page<CollectionItem<CollectionSchema>>

interface Reads {
  fields: string[] | null
  expand: ExpandRead[]
}

/** Reads the pages of several queries in one request; after an answered failure each query is read alone, so only failing ones fail. */
export function createCollectionBatchReader(
  source: ContentSource,
  collections: CollectionRegistry,
  options: CollectionClientOptions = {},
) {
  const reader = createPageReader(options)
  const readOne = ({ collection, ...args }: CollectionQuery) =>
    createCollectionClient(collections[collection]!, source, options).find(
      args as never,
    ) as Promise<ItemsPage>

  const read = async (
    queries: readonly CollectionQuery[],
    { fields, expand }: Reads,
  ) => {
    const data = await contentRequest(
      source,
      ContentCollectionItemsBatchQuery,
      {
        queries: queries.map((query) => ({
          collection: query.collection,
          ...pageVariables(query),
        })),
        published: reader.published,
        fields,
        ...expandVariables(expand),
      },
    )
    return queries.map((query, index) =>
      reader.parsePage(
        collections[query.collection]!,
        data.collectionItemsBatch[index]?.items,
        { ...query, expand },
      ),
    )
  }

  return (queries: readonly CollectionQuery[]) =>
    readGrouped(
      queries,
      (query): Reads => ({
        fields: query.fields ? [...query.fields].toSorted() : null,
        expand: expandPaths(collections[query.collection]!, query.expand ?? []),
      }),
      read,
      readOne,
    )
}
