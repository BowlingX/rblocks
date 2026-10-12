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
import { expandPaths } from './expand.js'
import { ContentCollectionItemsBatchQuery } from './operations.js'
import {
  type CollectionClientOptions,
  createPageReader,
  type PageArgs,
  pageVariables,
  type StoredRow,
} from './page-reader.js'

/** One read of a batch: a collection, its filter and the rest of its `find` arguments. */
export interface CollectionQuery extends PageArgs {
  collection: string
  where?: Record<string, unknown>
}

type ItemsPage = Page<CollectionItem<CollectionSchema>>

/** What a query reads of each item: its fields, all when null, and its normalized expand paths. */
interface Reads {
  fields: string[] | null
  expand: string[]
}

interface ReadGroup {
  reads: Reads
  indexes: number[]
}

/**
 * Reads the pages of several queries, of any collections, in one request and
 * one SQL statement per set of read fields and paths. When a request fails
 * with an answer, each of its queries is read on its own, so only the failing
 * ones fail; a transient failure fails them all.
 */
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
          expand,
          withExpand: expand.length > 0,
        },
      )
      return queries.map((query, index) => {
        const rows: StoredRow[] = (
          data.collectionItemsBatch[index]?.items ?? []
        ).filter((row) => row !== null)
        return {
          status: 'fulfilled',
          value: reader.parsePage(collections[query.collection]!, rows, {
            ...query,
            expand,
          }),
        }
      })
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
