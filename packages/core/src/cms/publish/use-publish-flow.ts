'use client'

import { useCallback, useMemo, useState } from 'react'

import { useApolloClient, useMutation, useQuery } from '@apollo/client/react'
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
  submittedPublishId: string | null
  error: string | null
  clearError: () => void
  submitNow: (comment: string | null, opIds: string[]) => Promise<boolean>
}

export function usePublishFlow(): UsePublishFlow {
  const intl = useIntl()
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submittedPublishId, setSubmittedPublishId] = useState<string | null>(
    null,
  )

  const client = useApolloClient()
  const [submitMutation] = useMutation(SubmitPublishMutation, {
    fetchPolicy: 'no-cache',
  })

  const { data, loading } = useQuery(DraftPublishQuery, {
    fetchPolicy: 'cache-first',
  })
  const { data: latestData } = useQuery(LatestSubmittedPublishQuery, {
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
      let submitted: { rowId: string; submittedAt?: string | null } | undefined
      try {
        const res = await submitMutation({
          variables: { publishId, opIds, comment },
        })
        submitted = res.data?.submitPublish?.result ?? undefined
      } catch {
        setError(intl.formatMessage(messages.publishFailed))
        return false
      } finally {
        setSubmitting(false)
      }
      const submittedId = submitted?.rowId ?? publishId
      setSubmittedPublishId(submittedId)
      client.writeQuery({
        query: LatestSubmittedPublishQuery,
        data: {
          latestSubmittedPublish: {
            __typename: 'Publish',
            rowId: submittedId,
            status: 'pending',
            errorReason: null,
            submittedAt: submitted?.submittedAt ?? new Date().toISOString(),
          },
        },
      })
      return true
    },
    [draft?.rowId, submitMutation, client, intl],
  )

  const clearError = useCallback(() => setError(null), [])

  return {
    draft,
    loading,
    submitting,
    inFlight,
    latestFailed,
    submittedPublishId,
    error,
    clearError,
    submitNow,
  }
}
