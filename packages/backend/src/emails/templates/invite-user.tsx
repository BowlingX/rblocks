import { type MessageValue, useIntl } from 'react-intl'

import type { InviteUserProps } from '../registry.js'

import { EmailShell } from './email-shell.js'

export function InviteUser({
  userName,
  appName,
  url,
  expiresInDays,
}: InviteUserProps) {
  const intl = useIntl()
  return (
    <EmailShell
      heading={intl.formatMessage<{ readonly appName: MessageValue }>(
        { defaultMessage: 'You have been invited to {appName}' },
        { appName },
      )}
      userName={userName}
      buttonLabel={intl.formatMessage({
        defaultMessage: 'Set up your account',
      })}
      url={url}
      footerText={intl.formatMessage({
        defaultMessage:
          'If you were not expecting this invitation, you can safely ignore this email.',
      })}
    >
      {intl.formatMessage<{ readonly days: number | bigint }>(
        {
          defaultMessage:
            'An administrator created an account for you. Click the button below to choose how you sign in. This link expires in {days, plural, one {# day} other {# days}}.',
        },
        { days: expiresInDays },
      )}
    </EmailShell>
  )
}
