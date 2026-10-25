import type { ApolloClient } from '@apollo/client'

import type { PendingChanges } from './diff-variants.js'

import {
  CreateDocumentVariantMutation,
  DeleteDocumentVariantMutation,
  FetchDocumentVariantsQuery,
  UpdateDocumentVariantSettingsMutation,
} from './operations.js'

/** Fails with the first failed write, but refetches the list once after all of them settle and resolves only after that refetch. */
export async function saveVariants(
  client: ApolloClient,
  documentId: string,
  pending: PendingChanges,
) {
  const writes = [
    ...pending.toUpdate.map(({ rowId, ...settings }) =>
      client.mutate({
        mutation: UpdateDocumentVariantSettingsMutation,
        variables: { variantId: rowId, ...settings },
      }),
    ),
    ...pending.toCreate.map((variant) =>
      client.mutate({
        mutation: CreateDocumentVariantMutation,
        variables: { documentId, ...variant },
      }),
    ),
    ...pending.toDelete.map((variantId) =>
      client.mutate({
        mutation: DeleteDocumentVariantMutation,
        variables: { variantId },
      }),
    ),
  ]
  if (writes.length === 0) return
  const refetched = Promise.allSettled(writes).then(() =>
    client.query({
      query: FetchDocumentVariantsQuery,
      variables: { documentId },
      fetchPolicy: 'network-only',
    }),
  )
  await Promise.all([...writes, refetched])
}
