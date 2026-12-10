import type { McpCollectionItemStateFragment } from '#gql/graphql.js'
import type { GraphQLClient } from '#graphql/client.js'

import { ToolError, ToolErrorCode } from '#tools/result.js'

import { CollectionItemStateQuery, ItemUsageCountQuery } from './operations.js'

/** The stored state of `id`; refuses an id that is missing or belongs to another collection. */
export async function readItemState(
  gql: GraphQLClient,
  collection: string,
  id: string,
) {
  const data = await gql(CollectionItemStateQuery, { id })
  const state = data.collectionItem
  if (state?.collection?.name !== collection) {
    throw new ToolError(
      `No item ${id} in collection "${collection}"; find_collection_items lists its ids.`,
      ToolErrorCode.RowMissing,
    )
  }
  return state
}

/** A live item cannot be deleted permanently, also while it is in the trash. */
export const isLive = (item: { publishedAt?: string | null }) =>
  item.publishedAt != null

/** References from documents and other items to `itemIds`. */
export async function usageCount(gql: GraphQLClient, itemIds: string[]) {
  const data = await gql(ItemUsageCountQuery, { itemIds })
  return data.collectionItemUsages?.totalCount ?? 0
}

/** An item as stored, unparsed: for trashed items and items that no longer fit the schema. */
export const rawItem = (
  state: McpCollectionItemStateFragment,
  { live = false } = {},
) => ({
  id: state.rowId,
  revision: state.revision,
  status: state.status ?? 'draft',
  data: ((live ? state.liveData : state.draftData) ?? {}) as Record<
    string,
    unknown
  >,
  createdAt: state.createdAt,
  updatedAt: state.updatedAt,
  publishedAt: state.publishedAt ?? null,
  ...(state.deletedAt ? { deletedAt: state.deletedAt } : {}),
})
