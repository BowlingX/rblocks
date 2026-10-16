'use client'

import { useCallback } from 'react'

import { type MessageDescriptor, type MessageValue, useIntl } from 'react-intl'

import { useErrorMessage } from '#errors/use-error-message.js'
import { useToast } from '#ui/toast'

/** Error toast with the failed action as title and the resolved error as description. */
export function useFailureToast(title: MessageDescriptor) {
  const intl = useIntl()
  const toast = useToast()
  const describeError = useErrorMessage()
  return useCallback(
    (error: unknown, values?: Record<string, MessageValue>) =>
      toast.add({
        title: intl.formatMessage(title, values),
        description: describeError(error),
        type: 'error',
      }),
    [toast, intl, describeError, title],
  )
}
