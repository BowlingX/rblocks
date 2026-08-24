import type { PublishOperationChangedSubscription } from '#gql/graphql.js'

type OperationChange = NonNullable<
  PublishOperationChangedSubscription['publishOperationChanged']
>
type OperationPublish = NonNullable<OperationChange['operation']>['publish']

export type OperationChangeAction =
  | { kind: 'ignore' }
  | { kind: 'write'; publish: NonNullable<OperationPublish> }
  | { kind: 'refetch' }

function isContentSyncNoise(change: OperationChange) {
  const op = change.operation
  return (
    change.event === 'update' &&
    op?.__typename === 'PublishOperationPublishContent' &&
    op.status === 'pending' &&
    op.publish?.status === 'draft'
  )
}

// Content syncs re-upsert their pending op per hash change; that noise is
// ignored, draft changes are written to the cache, anything else refetches.
export function operationChangeAction(
  change: OperationChange | null | undefined,
): OperationChangeAction {
  const op = change?.operation
  if (!op || isContentSyncNoise(change)) return { kind: 'ignore' }
  if (op.publish?.status === 'draft') {
    return { kind: 'write', publish: op.publish }
  }
  return { kind: 'refetch' }
}
