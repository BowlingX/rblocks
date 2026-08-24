'use client'

import type { PublishOpKind } from '#gql/graphql.js'

import { useDraftPublishOps } from './use-draft-publish-ops.js'

/** Whether the draft publish holds a pending op of this kind targeting the variant. */
export function useHasPendingVariantOp(
  variantId: string,
  operation: PublishOpKind,
) {
  const { ops } = useDraftPublishOps()
  return ops.some(
    (op) =>
      op.status === 'pending' &&
      op.operation === operation &&
      op.targetId === variantId,
  )
}
