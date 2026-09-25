'use client'

import { useCallback, useMemo, useState } from 'react'

import type { ApolloClient } from '@apollo/client'

import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { useConnectionPagination } from '#cms/restore/use-connection-pagination.js'
import type {
  PublishOpFragment as PublishOpRow,
  PublishSummaryFragment as PublishRow,
} from '#gql/graphql.js'

import {
  LatestSubmittedPublishQuery,
  SubmitPublishMutation,
} from './operations.js'
import { useDraftPublishOps } from './use-draft-publish-ops.js'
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
  /** Pending ops loaded so far (paged). */
  ops: PublishOp[]
  /** All pending ops, loaded or not. */
  pendingCount: number
}

/** Which pending ops to submit: `opIds` (null: all) minus `excludeOpIds`. */
export interface OpsSelection {
  opIds: string[] | null
  excludeOpIds: string[] | null
}

export type OpsPagination = Omit<
  ReturnType<typeof useConnectionPagination>,
  'totalCount'
>

export interface FailedPublish {
  rowId: string
  errorReason: string | null
}

interface UsePublishFlow {
  draft: PublishSummary | null
  pagination: OpsPagination
  loading: boolean
  submitting: boolean
  inFlight: boolean
  latestFailed: FailedPublish | null
  submittedPublishId: string | null
  error: string | null
  clearError: () => void
  submitNow: (
    comment: string | null,
    selection: OpsSelection,
  ) => Promise<boolean>
}

type DraftPublishOps = ReturnType<typeof useDraftPublishOps>

function toDraftSummary(
  publish: DraftPublishOps['publish'],
  ops: DraftPublishOps['ops'],
  totalCount: number,
): PublishSummary | null {
  return publish
    ? { ...publish, ops: [...ops], pendingCount: totalCount }
    : null
}

type SubmittedPublish = { rowId: string; submittedAt?: string | null }

function writeLatestSubmitted(
  client: ApolloClient,
  { rowId, submittedAt }: SubmittedPublish,
) {
  client.writeQuery({
    query: LatestSubmittedPublishQuery,
    data: {
      latestSubmittedPublish: {
        __typename: 'Publish',
        rowId,
        status: 'pending',
        errorReason: null,
        submittedAt: submittedAt ?? new Date().toISOString(),
      },
    },
  })
  return rowId
}

function useSubmitPublish(publishId: string | undefined) {
  const intl = useIntl()
  const client = useApolloClient()
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submittedPublishId, setSubmittedPublishId] = useState<string | null>(
    null,
  )
  const [submitMutation] = useMutation(SubmitPublishMutation, {
    fetchPolicy: 'no-cache',
  })

  const submitNow = useCallback(
    async (comment: string | null, selection: OpsSelection) => {
      if (!publishId || selection.opIds?.length === 0) return false
      setSubmitting(true)
      setError(null)
      let submitted: SubmittedPublish | undefined
      try {
        const res = await submitMutation({
          variables: { publishId, comment, ...selection },
        })
        submitted = res.data?.submitPublish?.result ?? undefined
      } catch {
        setError(intl.formatMessage(messages.publishFailed))
        return false
      } finally {
        setSubmitting(false)
      }
      setSubmittedPublishId(
        writeLatestSubmitted(client, submitted ?? { rowId: publishId }),
      )
      return true
    },
    [publishId, submitMutation, client, intl],
  )

  const clearError = useCallback(() => setError(null), [])

  return { submitting, submittedPublishId, error, clearError, submitNow }
}

export function usePublishFlow(): UsePublishFlow {
  const {
    publish,
    ops,
    totalCount,
    loading,
    hasNextPage,
    loadingMore,
    loadMore,
  } = useDraftPublishOps()
  const { data: latestData } = useQuery(LatestSubmittedPublishQuery, {
    fetchPolicy: 'cache-first',
  })

  const draft = useMemo(
    () => toDraftSummary(publish, ops, totalCount),
    [publish, ops, totalCount],
  )
  const pagination = useMemo(
    () => ({ hasNextPage, loadingMore, loadMore }),
    [hasNextPage, loadingMore, loadMore],
  )
  const submit = useSubmitPublish(draft?.rowId)

  const latest = latestData?.latestSubmittedPublish ?? null
  const inFlight = latest?.status === 'pending' || latest?.status === 'applying'
  const latestFailed: FailedPublish | null =
    latest?.status === 'failed'
      ? { rowId: latest.rowId, errorReason: latest.errorReason ?? null }
      : null

  return { draft, pagination, loading, inFlight, latestFailed, ...submit }
}
