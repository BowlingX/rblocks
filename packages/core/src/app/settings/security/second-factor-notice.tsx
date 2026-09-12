'use client'

import { useIntl } from 'react-intl'

import { Alert } from '#ui/alert'

import { messages } from './second-factor-notice.lang.js'
import { useSecondFactorLock } from './use-second-factor-lock.js'

export function SecondFactorNotice() {
  const intl = useIntl()
  const { lastFactor } = useSecondFactorLock()
  if (!lastFactor) return null
  return (
    <Alert variant="info" layout="banner">
      {intl.formatMessage(messages.enforced)}
    </Alert>
  )
}
