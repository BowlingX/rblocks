'use client'

import { useCallback } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import { useErrorMessage } from '#errors/use-error-message.js'
import { useToast } from '#ui/toast'

/** Error toast with the failed action as title and the resolved error as description. */
export function useFailureToast(title: MessageDescriptor) {
  const intl = useIntl()
  const toast = useToast()
  const describeError = useErrorMessage()
  return useCallback(
    (error: unknown) =>
      toast.add({
        title: intl.formatMessage(title),
        description: describeError(error),
        type: 'error',
      }),
    [toast, intl, describeError, title],
  )
}
