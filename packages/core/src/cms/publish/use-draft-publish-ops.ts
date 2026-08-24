'use client'

import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import { useFragment } from '#gql/fragment-masking.js'

import {
  DraftPublishQuery,
  PublishFragment,
  PublishOpFragment,
} from './operations.js'

/** The draft publish and its unmasked ops, from the cache `PublishFlow` keeps live. */
export function useDraftPublishOps() {
  const { data, loading } = useQuery(DraftPublishQuery, {
    fetchPolicy: 'cache-first',
  })
  const publish = useFragment(PublishFragment, data?.draftPublish)
  const opRefs = useMemo(
    () =>
      (publish?.publishOperations.nodes ?? []).filter(
        (node): node is NonNullable<typeof node> => node !== null,
      ),
    [publish],
  )
  const ops = useFragment(PublishOpFragment, opRefs)
  return { publish, ops, loading }
}
