import { FormattedMessage, useIntl } from 'react-intl'

import type { ResetPasswordProps } from '../registry.js'

import { EmailShell } from './email-shell.js'

export function ResetPassword({ userName, url }: ResetPasswordProps) {
  const intl = useIntl()
  return (
    <EmailShell
      heading={intl.formatMessage({
        defaultMessage: 'Reset your password',
      })}
      userName={userName}
      buttonLabel={intl.formatMessage({
        defaultMessage: 'Reset password',
      })}
      url={url}
      footerText={intl.formatMessage({
        defaultMessage:
          'If you didn’t request a password reset, you can safely ignore this email — your password stays unchanged.',
      })}
    >
      <FormattedMessage defaultMessage="Click the button below to choose a new password. This link expires in one hour." />
    </EmailShell>
  )
}
