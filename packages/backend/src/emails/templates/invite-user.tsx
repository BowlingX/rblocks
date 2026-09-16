import { Text } from 'react-email'
import { useIntl } from 'react-intl'

import type { InviteUserProps } from '../registry.js'

import { EmailShell } from './email-shell.js'
import * as styles from './shared.js'

export function InviteUser({
  userName,
  appName,
  url,
  expiresInDays,
}: InviteUserProps) {
  const intl = useIntl()
  const heading = intl.formatMessage(
    { defaultMessage: 'You have been invited to {appName}' },
    { appName },
  )
  return (
    <EmailShell
      preview={heading}
      heading={heading}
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
      <Text style={styles.text}>
        {intl.formatMessage(
          {
            defaultMessage:
              'An administrator created an account for you. Click the button below to choose how you sign in. This link expires in {days, plural, one {# day} other {# days}}.',
          },
          { days: expiresInDays },
        )}
      </Text>
    </EmailShell>
  )
}
