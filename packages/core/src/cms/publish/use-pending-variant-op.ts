'use client'

import { useCallback } from 'react'

import type { ApolloCache, TypedDocumentNode } from '@apollo/client'

import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import { noop } from 'es-toolkit'

import type { PublishOpKind } from '#gql/graphql.js'

import { DraftPublishQuery, PendingVariantOpQuery } from './operations.js'
import {
  DRAFT_PUBLISH_VARS,
  refetchDraftPublish,
} from './use-draft-publish-ops.js'

/** Whether the draft publish holds a pending op of this kind targeting the variant. */
export function useHasPendingVariantOp(
  variantId: string,
  operation: PublishOpKind,
) {
  const { data } = useQuery(PendingVariantOpQuery, {
    variables: { targetId: variantId, operation },
  })
  return (data?.draftPublish?.publishOperations.nodes.length ?? 0) > 0
}

/** Drops cached pending-op probes (of one variant, or all), so mounted probes refetch and unmounted ones fetch on their next mount. */
export function evictPendingVariantOps(cache: ApolloCache, targetId?: string) {
  const rowId = cache.readQuery({
    query: DraftPublishQuery,
    variables: DRAFT_PUBLISH_VARS,
    returnPartialData: true,
  })?.draftPublish?.rowId
  if (!rowId) return
  const probeKey = `"targetId"${targetId ? `:${JSON.stringify(targetId)}` : ''}`
  cache.modify({
    id: cache.identify({ __typename: 'Publish', rowId }),
    fields: {
      publishOperations: (value, { storeFieldName, DELETE }) =>
        storeFieldName.includes(probeKey) ? DELETE : value,
    },
  })
}

/** Queues a variant op; resolves once the variant's probes show it. */
export function useQueueVariantOp<TData>(
  mutation: TypedDocumentNode<TData, { variantId: string }>,
  variantId: string,
  operation: PublishOpKind,
) {
  const client = useApolloClient()
  const [mutate, { loading }] = useMutation(mutation)
  const queued = useHasPendingVariantOp(variantId, operation)
  const queue = useCallback(async () => {
    await mutate({
      variables: { variantId },
      update: (cache) => evictPendingVariantOps(cache, variantId),
      refetchQueries: ['PendingVariantOp'],
      awaitRefetchQueries: true,
    })
    refetchDraftPublish(client).catch(noop)
  }, [client, mutate, variantId])
  return { queue, loading, queued }
}
