'use client'

import { useCallback } from 'react'

import { type TypedMessageDescriptor, useIntl } from 'react-intl'

import { errorMessages } from '#errors/error-messages.js'

import type { AuthActionError } from './use-auth-form.js'

import { authMessageFor } from './auth-error-messages.js'

export function useAuthErrorMessage() {
  const intl = useIntl()
  return useCallback(
    (error: AuthActionError, fallback?: TypedMessageDescriptor) => {
      const descriptor = authMessageFor(error.code)
      if (descriptor) return intl.formatMessage(descriptor)
      if (error.message) return error.message
      return intl.formatMessage(fallback ?? errorMessages.generic)
    },
    [intl],
  )
}
