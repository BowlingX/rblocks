import { Text } from 'react-email'
import { useIntl } from 'react-intl'

import type { ChangeEmailConfirmationProps } from '../registry.js'

import { EmailShell } from './email-shell.js'
import * as styles from './shared.js'

export function ChangeEmailConfirmation({
  userName,
  newEmail,
  url,
}: ChangeEmailConfirmationProps) {
  const intl = useIntl()
  return (
    <EmailShell
      preview={intl.formatMessage(
        { defaultMessage: 'Approve changing your email to {newEmail}' },
        { newEmail },
      )}
      heading={intl.formatMessage({ defaultMessage: 'Approve email change' })}
      userName={userName}
      buttonLabel={intl.formatMessage({
        defaultMessage: 'Approve email change',
      })}
      url={url}
      footerText={intl.formatMessage({
        defaultMessage:
          'If you didn’t request this change, you can safely ignore this email.',
      })}
    >
      <Text style={styles.text}>
        {intl.formatMessage(
          {
            defaultMessage:
              'You requested to change your account email to <strong>{newEmail}</strong>. Click the button below to approve this change.',
          },
          { newEmail },
        )}
      </Text>
    </EmailShell>
  )
}
