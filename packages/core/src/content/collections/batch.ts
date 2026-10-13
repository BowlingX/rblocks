import type {
  CollectionRegistry,
  CollectionSchema,
} from '#schema/collection.js'

import { isTransientRequestError } from '#cms/execute-graphql.js'
import { canonicalJson } from '#utils/canonical-json'

import type { Page } from '../page.js'
import type { CollectionItem } from './types.js'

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

interface ReadGroup {
  reads: Reads
  indexes: number[]
}

/** Reads the pages of several queries in one request; after an answered failure each query is read alone, so only failing ones fail. */
export function createCollectionBatchReader(
  source: ContentSource,
  collections: CollectionRegistry,
  options: CollectionClientOptions = {},
) {
  const reader = createPageReader(options)
  const each = (queries: readonly CollectionQuery[]) =>
    Promise.allSettled(
      queries.map(
        ({ collection, ...args }) =>
          createCollectionClient(
            collections[collection]!,
            source,
            options,
          ).find(args as never) as Promise<ItemsPage>,
      ),
    )

  async function readGroup(
    queries: readonly CollectionQuery[],
    { fields, expand }: Reads,
  ): Promise<PromiseSettledResult<ItemsPage>[]> {
    try {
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
      return queries.map((query, index) => ({
        status: 'fulfilled',
        value: reader.parsePage(
          collections[query.collection]!,
          data.collectionItemsBatch[index]?.items,
          { ...query, expand },
        ),
      }))
    } catch (error) {
      if (!isTransientRequestError(error)) return each(queries)
      return queries.map(() => ({ status: 'rejected', reason: error }))
    }
  }

  return async (queries: readonly CollectionQuery[]) => {
    const settled: PromiseSettledResult<ItemsPage>[] = []
    const groups = new Map<string, ReadGroup>()
    for (const [index, query] of queries.entries()) {
      try {
        const reads = {
          fields: query.fields ? [...query.fields].toSorted() : null,
          expand: expandPaths(
            collections[query.collection]!,
            query.expand ?? [],
          ),
        }
        const key = canonicalJson(reads)
        const group = groups.get(key) ?? { reads, indexes: [] }
        group.indexes.push(index)
        groups.set(key, group)
      } catch (reason) {
        settled[index] = { status: 'rejected', reason }
      }
    }
    await Promise.all(
      [...groups.values()].map(async ({ reads, indexes }) => {
        const pages = await readGroup(
          indexes.map((index) => queries[index]!),
          reads,
        )
        for (const [position, index] of indexes.entries()) {
          settled[index] = pages[position]!
        }
      }),
    )
    return settled
  }
}
