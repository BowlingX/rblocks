import type { HydratePublishQuery } from '#gql/graphql.js'

type AffectedTargets = NonNullable<
  NonNullable<HydratePublishQuery['publish']>['affectedTargets']
>

export function hydratePublishPayload(
  publishId: string,
  targets: Omit<AffectedTargets, '__typename'> | null,
): { data: HydratePublishQuery } {
  return {
    data: {
      __typename: 'Query',
      publish: {
        __typename: 'Publish',
        rowId: publishId,
        affectedTargets: targets && {
          __typename: 'PublishAffectedTarget',
          ...targets,
        },
      },
    },
  }
}

export function nullPublishPayload(): { data: HydratePublishQuery } {
  return { data: { __typename: 'Query', publish: null } }
}
