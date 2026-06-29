'use client'

import { useCallback } from 'react'

import { useIntl } from 'react-intl'

import { errorMessages } from './error-messages.js'
import { extractErrorCode } from './extract-error-code.js'

export function useErrorMessage() {
  const intl = useIntl()
  return useCallback(
    (error: unknown): string => {
      const code = extractErrorCode(error)
      if (code) return intl.formatMessage(errorMessages[code])
      if (error instanceof Error && error.message) return error.message
      return intl.formatMessage(errorMessages.generic)
    },
    [intl],
  )
}
