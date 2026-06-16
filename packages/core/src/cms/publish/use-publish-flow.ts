'use client'

import { useCallback, useMemo, useState } from 'react'

import { useMutation, useQuery } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type {
  PublishOpFragment as PublishOpRow,
  PublishWithOpsFragment as PublishRow,
} from '#gql/graphql.js'

import { useFragment } from '#gql/fragment-masking.js'

import {
  DraftPublishQuery,
  LatestSubmittedPublishQuery,
  PublishFragment,
  PublishOpFragment,
  SubmitPublishMutation,
} from './operations.js'
import { messages } from './use-publish-flow.lang.js'

export type {
  PublishOpKind,
  PublishOpStatus,
  PublishStatus,
  PublishTreeKind,
} from '#gql/graphql.js'

export type PublishOp = PublishOpRow extends infer T
  ? T extends unknown
    ? Omit<T, ' $fragmentName'>
    : never
  : never

export type PublishSummary = Pick<
  PublishRow,
  'rowId' | 'status' | 'comment' | 'submittedAt' | 'appliedAt' | 'errorReason'
> & {
  ops: PublishOp[]
}

export interface FailedPublish {
  rowId: string
  errorReason: string | null
}

interface UsePublishFlow {
  draft: PublishSummary | null
  loading: boolean
  submitting: boolean
  inFlight: boolean
  latestFailed: FailedPublish | null
  error: string | null
  submitNow: (comment: string | null, opIds: string[]) => Promise<boolean>
}

export function usePublishFlow(): UsePublishFlow {
  const intl = useIntl()
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [submitMutation] = useMutation(SubmitPublishMutation)

  // Both caches are kept live by <PublishFlow> (mounted above the editor room),
  // so this only reads them — no subscription here, which means a remounting
  // consumer never opens a resubscribe gap.
  const {
    data,
    loading,
    refetch: refetchDraft,
  } = useQuery(DraftPublishQuery, { fetchPolicy: 'cache-first' })
  const { data: latestData, refetch: refetchLatest } = useQuery(
    LatestSubmittedPublishQuery,
    { fetchPolicy: 'cache-first' },
  )

  const publish = useFragment(PublishFragment, data?.draftPublish)
  const opRefs = useMemo(
    () =>
      (publish?.publishOperations.nodes ?? []).filter(
        (node): node is NonNullable<typeof node> => node !== null,
      ),
    [publish],
  )
  const ops = useFragment(PublishOpFragment, opRefs)

  const draft: PublishSummary | null = useMemo(() => {
    if (!publish) return null
    const { publishOperations: _, ...rest } = publish
    return { ...rest, ops: [...ops] }
  }, [publish, ops])

  const latest = latestData?.latestSubmittedPublish ?? null
  const inFlight = latest?.status === 'pending' || latest?.status === 'applying'
  const latestFailed: FailedPublish | null =
    latest?.status === 'failed'
      ? { rowId: latest.rowId, errorReason: latest.errorReason ?? null }
      : null

  const submitNow = useCallback(
    async (comment: string | null, opIds: string[]) => {
      const publishId = draft?.rowId
      if (!publishId || opIds.length === 0) return false
      setSubmitting(true)
      setError(null)
      try {
        await submitMutation({ variables: { publishId, opIds, comment } })
        await Promise.all([refetchDraft(), refetchLatest()])
        return true
      } catch {
        setError(intl.formatMessage(messages.publishFailed))
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [draft?.rowId, submitMutation, refetchDraft, refetchLatest, intl],
  )

  return {
    draft,
    loading,
    submitting,
    inFlight,
    latestFailed,
    error,
    submitNow,
  }
}
