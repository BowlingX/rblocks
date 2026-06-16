'use client'

import { useIntl } from 'react-intl'

import { Alert } from '#ui/alert'

import { messages } from './publish-failed-banner.lang.js'

interface PublishFailedBannerProps {
  errorReason: string | null
}

export function PublishFailedBanner({ errorReason }: PublishFailedBannerProps) {
  const intl = useIntl()
  return (
    <Alert variant="destructive" title={intl.formatMessage(messages.title)}>
      {errorReason ?? intl.formatMessage(messages.genericReason)}
    </Alert>
  )
}
