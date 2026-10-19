import { PAGE_MAX } from '@rblocks/core/internal/content/page.js'
import { mapWithConcurrency } from '@rblocks/core/schema'
import { isUuid } from '@rblocks/core/utils/uuid'
import { chunk } from 'es-toolkit'

import type { GraphQLClient } from '#graphql/client.js'

import { ResolveCollectionItemsQuery } from '#graphql/operations.js'

import { RESOLVE_CONCURRENCY } from './ops.js'

/** The draft items each collection holds among the ids a write names. */
export type ItemResolutions = Map<string, Set<string>>

const READS_PER_REQUEST = 100

/** Runs before the write, so an id of a missing or deleted item is refused by name. */
export async function fetchItems(
  gql: GraphQLClient,
  ids: ReadonlyMap<string, ReadonlySet<string>>,
) {
  const found: ItemResolutions = new Map(
    [...ids.keys()].map((collection) => [collection, new Set()]),
  )
  const reads = [...ids].flatMap(([collection, wanted]) =>
    chunk(
      [...wanted].filter((id) => isUuid(id)),
      PAGE_MAX,
    ).map((part) => ({
      collection,
      filter: { $id: { in: part } },
      first: part.length,
    })),
  )
  const pages = await mapWithConcurrency(
    chunk(reads, READS_PER_REQUEST),
    async (queries) =>
      (await gql(ResolveCollectionItemsQuery, { queries }))
        .collectionItemsBatch,
    RESOLVE_CONCURRENCY,
  )
  for (const [index, entry] of pages.flat().entries()) {
    const known = found.get(reads[index]!.collection)!
    for (const item of entry.items) if (item) known.add(item.rowId)
  }
  return found
}
