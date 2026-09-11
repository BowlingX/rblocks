import { Text } from 'react-email'
import { useIntl } from 'react-intl'

import type { InviteUserProps } from '../registry.js'

import { EmailShell } from './email-shell.js'
import * as styles from './shared.js'

export function InviteUser({
  userName,
  appName,
  url,
  mode,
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
      buttonLabel={
        mode === 'password'
          ? intl.formatMessage({ defaultMessage: 'Set up your account' })
          : intl.formatMessage({ defaultMessage: 'Sign in' })
      }
      url={url}
      footerText={intl.formatMessage({
        defaultMessage:
          'If you were not expecting this invitation, you can safely ignore this email.',
      })}
    >
      <Text style={styles.text}>
        {mode === 'password'
          ? intl.formatMessage(
              {
                defaultMessage:
                  'An administrator created an account for you. Click the button below to choose a password. This link expires in {days, plural, one {# day} other {# days}}.',
              },
              { days: expiresInDays },
            )
          : intl.formatMessage({
              defaultMessage:
                'An administrator created an account for you. Sign in with your organisation account to get started.',
            })}
      </Text>
    </EmailShell>
  )
}
