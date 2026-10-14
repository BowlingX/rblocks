'use client'

import { useCallback, useEffect, useMemo, useRef } from 'react'

import { useApolloClient, useQuery } from '@apollo/client/react'

import type { DocumentVariantContextInput } from '#gql/graphql.js'

import type { StaticDocument } from '../static/types.js'

import { useDocumentVariants } from '../document-variants/use-document-variants.js'
import { FetchPreviewSnapshotQuery } from './operations.js'

export type PreviewSnapshotState =
  | {
      status: 'loading' | 'not-found' | 'error'
      document: null
      refetch: () => Promise<void>
    }
  | {
      status: 'ready'
      document: StaticDocument
      refetch: () => Promise<void>
    }

// Evicts cached snapshots on publish-state changes so live preview never goes stale.
function usePublishStateInvalidation(documentId: string | null) {
  const client = useApolloClient()
  const { variants } = useDocumentVariants(documentId, null)
  const signature = useMemo(
    () =>
      variants.map((variant) => `${variant.rowId}:${variant.status}`).join(),
    [variants],
  )

  const previousRef = useRef<string | null>(null)
  useEffect(() => {
    const previous = previousRef.current
    previousRef.current = signature
    if (!previous || previous === signature || !documentId) return
    client.cache.evict({
      id: client.cache.identify({ __typename: 'Document', rowId: documentId }),
      fieldName: 'resolvedDocument',
    })
  }, [signature, documentId, client])
}

/** What a snapshot reads; null skips it. */
export interface PreviewSnapshotRead {
  context: DocumentVariantContextInput
  published: boolean
  publishedSymbols: boolean
}

export function usePreviewSnapshot(
  documentId: string | null,
  read: PreviewSnapshotRead | null,
): PreviewSnapshotState {
  const skip = !documentId || !read
  usePublishStateInvalidation(documentId)

  const { data, loading, error, refetch } = useQuery(
    FetchPreviewSnapshotQuery,
    {
      variables: { documentId: documentId ?? '', ...read },
      skip,
      // Paint the cached snapshot, refresh once per open; later switches serve from cache.
      fetchPolicy: 'cache-and-network',
      nextFetchPolicy: () => 'cache-first',
    },
  )

  const snapshot = useMemo(
    () => (data?.document?.resolvedDocument as StaticDocument | null) ?? null,
    [data],
  )

  const doRefetch = useCallback(async () => {
    await refetch().catch(() => null)
  }, [refetch])

  const pending = skip || loading
  return useMemo<PreviewSnapshotState>(() => {
    if (snapshot)
      return { status: 'ready', document: snapshot, refetch: doRefetch }
    if (error) return { status: 'error', document: null, refetch: doRefetch }
    return pending
      ? { status: 'loading', document: null, refetch: doRefetch }
      : { status: 'not-found', document: null, refetch: doRefetch }
  }, [snapshot, pending, error, doRefetch])
}
