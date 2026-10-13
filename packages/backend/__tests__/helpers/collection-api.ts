import type { CollectionSchema } from '@rblocks/core/schema'

import { buildContentIndexSpec } from '@rblocks/core/cms/index-spec'

import { graphql } from '#gql/gql.js'
import { HOST_APP_CLIENT_SCOPES } from '#lib/oauth-scopes.js'

import { runAuthenticatedGraphQLQuery, serviceBearerHeaders } from './utils.js'

const SyncMutation = graphql(`
  mutation SyncCollections($spec: JSON!) {
    syncContentIndexSpec(input: { spec: $spec }) {
      changed
    }
  }
`)

export const CreateItemMutation = graphql(`
  mutation CreateCollectionItem($collection: String!, $data: JSON!) {
    createCollectionItem(input: { pCollection: $collection, pData: $data }) {
      result {
        rowId
        revision
      }
    }
  }
`)

/** Runs `fn` while `collections` are the synced index spec, emptying it again afterwards. */
export async function withSyncedCollections<T>(
  collections: CollectionSchema[],
  fn: () => Promise<T>,
) {
  const machine = await serviceBearerHeaders(HOST_APP_CLIENT_SCOPES)
  await runAuthenticatedGraphQLQuery(SyncMutation, machine, {
    spec: buildContentIndexSpec({ collections }),
  })
  try {
    return await fn()
  } finally {
    await runAuthenticatedGraphQLQuery(SyncMutation, machine, {
      spec: buildContentIndexSpec({}),
    })
  }
}

/** Creates items through the API as the user of `headers`, returning each new item's id. */
export const itemCreator =
  (headers: Headers | Record<string, string>) =>
  async (collection: string, data: object) => {
    const created = await runAuthenticatedGraphQLQuery(
      CreateItemMutation,
      headers,
      { collection, data },
    )
    return created.data?.createCollectionItem?.result?.rowId ?? ''
  }
