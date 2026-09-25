'use client'

import { useCallback } from 'react'

import type { ApolloClient } from '@apollo/client'

import { useApolloClient, useQuery } from '@apollo/client/react'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { useConnectionPagination } from '#cms/restore/use-connection-pagination.js'
import { useFragment } from '#gql/fragment-masking.js'

import {
  DraftPublishQuery,
  PublishFragment,
  PublishOpFragment,
} from './operations.js'

/** Variables of the draft query every consumer shares, so they read one cache entry. */
export const DRAFT_PUBLISH_VARS = { first: 50 }

/** Refetches the draft with at least as many ops as are loaded, so open pages stay loaded. */
export function refetchDraftPublish(client: ApolloClient) {
  const loaded =
    client.readQuery({
      query: DraftPublishQuery,
      variables: DRAFT_PUBLISH_VARS,
    })?.draftPublish?.publishOperations.nodes.length ?? 0
  return client.query({
    query: DraftPublishQuery,
    variables: { first: Math.max(DRAFT_PUBLISH_VARS.first, loaded) },
    fetchPolicy: 'network-only',
  })
}

/** The draft publish and its pending ops, paged, from the cache `PublishFlow` keeps live. */
export function useDraftPublishOps() {
  const client = useApolloClient()
  const { data, loading } = useQuery(DraftPublishQuery, {
    variables: DRAFT_PUBLISH_VARS,
    fetchPolicy: 'cache-first',
  })
  const publish = useFragment(PublishFragment, data?.draftPublish)
  const connection = data?.draftPublish?.publishOperations
  const opRefs = useCompactNodes(connection?.nodes)
  const ops = useFragment(PublishOpFragment, opRefs)
  const fetchPage = useCallback(
    (after: string) =>
      client.query({
        query: DraftPublishQuery,
        variables: { ...DRAFT_PUBLISH_VARS, after },
        fetchPolicy: 'network-only',
      }),
    [client],
  )
  const pagination = useConnectionPagination(connection, fetchPage)
  return { publish, ops, loading, ...pagination }
}
