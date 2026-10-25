'use client'

import { useSubscription } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import { DocumentContentRestoredSubscription } from '#cms/restore'
import { useToast } from '#ui/toast'

import { messages } from './use-document-content-restored-guard.lang.js'

interface Options {
  documentId: string | null
  variantId: string | null
}

export function useDocumentContentRestoredGuard({
  documentId,
  variantId,
}: Options) {
  const intl = useIntl()
  const toast = useToast()

  useSubscription(DocumentContentRestoredSubscription, {
    skip: !documentId,
    ignoreResults: true,
    variables: { documentId: documentId ?? '' },
    onData({ data }) {
      const change = data.data?.documentContentRestored
      if (!change || !variantId || change.id !== variantId) return
      if (change.event === 'restored') {
        toast.add({
          title: intl.formatMessage(messages.restored),
          type: 'success',
        })
      }
    },
  })
}
