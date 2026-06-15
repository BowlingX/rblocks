'use client'

import { useCallback, useMemo, useState } from 'react'

import { useMutation, useQuery } from '@apollo/client/react'
import { type MessageDescriptor, useIntl } from 'react-intl'

import type {
  PublishOpFragment as PublishOpRow,
  PublishWithOpsFragment as PublishRow,
} from '#gql/graphql.js'

import { useFragment } from '#gql/fragment-masking.js'

import {
  CancelPublishMutation,
  DraftPublishQuery,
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

interface UsePublishFlow {
  draft: PublishSummary | null
  loading: boolean
  submitting: boolean
  error: string | null
  submitNow: (comment: string | null) => Promise<boolean>
  cancel: () => Promise<boolean>
}

export function usePublishFlow(): UsePublishFlow {
  const intl = useIntl()
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [submitMutation] = useMutation(SubmitPublishMutation)
  const [cancelMutation] = useMutation(CancelPublishMutation)

  // The DraftPublishQuery cache is kept live by <PublishFlow> (mounted above the
  // editor room), so this only reads it — no subscription here, which means a
  // remounting consumer never opens a resubscribe gap.
  const { data, loading, updateQuery } = useQuery(DraftPublishQuery, {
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

  const wrap = useCallback(
    async (
      action: () => Promise<unknown>,
      failureMessage: MessageDescriptor,
    ) => {
      setSubmitting(true)
      setError(null)
      try {
        await action()
        updateQuery(() => ({ draftPublish: null }))
        return true
      } catch {
        setError(intl.formatMessage(failureMessage))
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [intl, updateQuery],
  )

  const submitNow = useCallback(
    (comment: string | null) => {
      const publishId = draft?.rowId
      if (!publishId) return Promise.resolve(false)
      return wrap(
        () => submitMutation({ variables: { publishId, comment } }),
        messages.publishFailed,
      )
    },
    [draft?.rowId, submitMutation, wrap],
  )

  const cancel = useCallback(() => {
    const publishId = draft?.rowId
    if (!publishId) return Promise.resolve(false)
    return wrap(
      () => cancelMutation({ variables: { publishId } }),
      messages.cancelFailed,
    )
  }, [draft?.rowId, cancelMutation, wrap])

  return {
    draft,
    loading,
    submitting,
    error,
    submitNow,
    cancel,
  }
}
