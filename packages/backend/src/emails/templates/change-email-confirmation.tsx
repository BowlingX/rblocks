import { type MessageTag, type MessageValue, useIntl } from 'react-intl'

import type { ChangeEmailConfirmationProps } from '../registry.js'

import { defaultRichTextElements } from '../../lib/i18n/rich-text.js'
import { EmailShell } from './email-shell.js'

export function ChangeEmailConfirmation({
  userName,
  newEmail,
  url,
}: ChangeEmailConfirmationProps) {
  const intl = useIntl()
  return (
    <EmailShell
      preview={intl.formatMessage<{ readonly newEmail: MessageValue }>(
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
      {intl.formatMessage<{
        readonly newEmail: MessageValue
        readonly strong: MessageTag
      }>(
        {
          defaultMessage:
            'You requested to change your account email to <strong>{newEmail}</strong>. Click the button below to approve this change.',
        },
        { newEmail, strong: defaultRichTextElements.strong },
      )}
    </EmailShell>
  )
}
