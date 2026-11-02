'use client'

import { useSubscription } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { DocumentTarget } from '#app/document-session'

import { DocumentContentRestoredSubscription } from '#cms/restore'
import { useToast } from '#ui/toast'

import { messages } from './use-document-content-restored-guard.lang.js'

/** Toasts when the content of the open variant is restored from its history. */
export function useDocumentContentRestoredGuard(target: DocumentTarget | null) {
  const intl = useIntl()
  const toast = useToast()

  useSubscription(DocumentContentRestoredSubscription, {
    skip: !target,
    ignoreResults: true,
    variables: { documentId: target?.documentId ?? '' },
    onData({ data }) {
      const change = data.data?.documentContentRestored
      if (!change || change.id !== target?.variantId) return
      if (change.event === 'restored') {
        toast.add({
          title: intl.formatMessage(messages.restored),
          type: 'success',
        })
      }
    },
  })
}
