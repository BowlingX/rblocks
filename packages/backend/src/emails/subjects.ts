import type { IntlShape, MessageValue } from 'react-intl'

import type { EmailJob } from './registry.js'

export function subjectFor(job: EmailJob, intl: IntlShape) {
  switch (job.template) {
    case 'changeEmailConfirmation':
      return intl.formatMessage<{ readonly newEmail: MessageValue }>(
        { defaultMessage: 'Confirm your email change to {newEmail}' },
        { newEmail: job.props.newEmail },
      )
    case 'verifyEmail':
      return intl.formatMessage({
        defaultMessage: 'Verify your email address',
      })
    case 'resetPassword':
      return intl.formatMessage({
        defaultMessage: 'Reset your password',
      })
    case 'inviteUser':
      return intl.formatMessage<{ readonly appName: MessageValue }>(
        { defaultMessage: 'You have been invited to {appName}' },
        { appName: job.props.appName },
      )
  }
}
