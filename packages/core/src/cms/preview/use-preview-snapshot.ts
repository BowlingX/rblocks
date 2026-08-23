'use client'

import { useCallback, useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import type { StaticDocument } from '../static/types.js'

import { FetchPreviewSnapshotQuery } from './operations.js'

export type PreviewSnapshotState =
  | {
      status: 'loading' | 'not-found' | 'error'
      document: null
      refetch: () => void
    }
  | { status: 'ready'; document: StaticDocument; refetch: () => void }

function snapshotVariables(
  documentId: string | null,
  variantId: string | null,
  at: string | null,
) {
  return { documentId: documentId ?? '', variantId: variantId ?? '', at }
}

export function usePreviewSnapshot(
  documentId: string | null,
  variantId: string | null,
  at: string | null,
): PreviewSnapshotState {
  const skip = !documentId || !variantId
  const { data, loading, error, refetch } = useQuery(
    FetchPreviewSnapshotQuery,
    {
      variables: snapshotVariables(documentId, variantId, at),
      skip,
      // Cached snapshot paints immediately while a network refresh guards
      // against stale drafts; the renderer keeps the previous tree while a
      // refreshed snapshot prepares. After that first fetch the session
      // serves from cache, so variant/date switches stay instant.
      fetchPolicy: 'cache-and-network',
      nextFetchPolicy: () => 'cache-first',
    },
  )

  const snapshot = useMemo(
    () => (data?.document?.resolvedDocument as StaticDocument | null) ?? null,
    [data],
  )

  const doRefetch = useCallback(() => {
    void refetch()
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
