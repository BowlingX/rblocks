import { Text } from 'react-email'
import { FormattedMessage, useIntl } from 'react-intl'

import type { VerifyEmailProps } from '../registry.js'

import { EmailShell } from './email-shell.js'
import * as styles from './shared.js'

export function VerifyEmail({ userName, url }: VerifyEmailProps) {
  const intl = useIntl()
  return (
    <EmailShell
      preview={intl.formatMessage({
        defaultMessage: 'Verify your email address',
      })}
      heading={intl.formatMessage({
        defaultMessage: 'Verify your email address',
      })}
      userName={userName}
      buttonLabel={intl.formatMessage({
        defaultMessage: 'Verify email address',
      })}
      url={url}
      footerText={intl.formatMessage({
        defaultMessage:
          'If you didn’t request this, you can safely ignore this email.',
      })}
    >
      <Text style={styles.text}>
        <FormattedMessage defaultMessage="Click the button below to verify this email address for your account." />
      </Text>
    </EmailShell>
  )
}
