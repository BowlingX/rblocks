'use client'

import { useCallback, useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import type { StaticDocument } from '../static/types.js'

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
      // Paint the cached snapshot, refresh once per open against stale drafts;
      // after that first fetch the session serves variant/date switches from cache.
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
