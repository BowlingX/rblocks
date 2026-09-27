'use client'

import { useQuery } from '@apollo/client/react'

import type { PublishOpKind } from '#gql/graphql.js'

import { PendingVariantOpQuery } from './operations.js'

/** Whether the draft publish holds a pending op of this kind targeting the variant. */
export function useHasPendingVariantOp(
  variantId: string,
  operation: PublishOpKind,
) {
  const { data } = useQuery(PendingVariantOpQuery, {
    variables: { targetId: variantId, operation },
    fetchPolicy: 'cache-and-network',
  })
  return (data?.draftPublish?.publishOperations.nodes.length ?? 0) > 0
}
