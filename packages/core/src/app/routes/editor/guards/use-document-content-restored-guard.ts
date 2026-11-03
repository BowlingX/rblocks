'use client'

import { useSubscription } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { DocumentTarget } from '#app/document-session'
import type { DocumentContentRestoredSubscription as RestoredResult } from '#gql/graphql.js'

import { DocumentContentRestoredSubscription } from '#cms/restore'
import { useToast } from '#ui/toast'

import { messages } from './use-document-content-restored-guard.lang.js'

function restoredVariantId(data: RestoredResult | undefined) {
  const change = data?.documentContentRestored
  return change?.event === 'restored' ? change.id : null
}

/** Toasts when the content of the open variant is restored from its history. */
export function useDocumentContentRestoredGuard(target: DocumentTarget | null) {
  const intl = useIntl()
  const toast = useToast()

  useSubscription(DocumentContentRestoredSubscription, {
    skip: !target,
    ignoreResults: true,
    variables: { documentId: target?.documentId ?? '' },
    onData({ data }) {
      if (!target || restoredVariantId(data.data) !== target.variantId) return
      toast.add({
        title: intl.formatMessage(messages.restored),
        type: 'success',
      })
    },
  })
}
