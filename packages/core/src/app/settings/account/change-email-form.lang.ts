import {
  defineMessage,
  defineMessages,
  type MessageTag,
  type MessageValue,
} from 'react-intl'

export const messages = {
  ...defineMessages({
    changeEmail: { defaultMessage: 'Change email' },
    requestFailed: {
      defaultMessage: 'Could not request the email change. Please try again.',
    },
    confirmationEmailSent: { defaultMessage: 'Confirmation email sent' },
    verificationEmailSent: { defaultMessage: 'Verification email sent' },
    sending: { defaultMessage: 'Sending…' },
  }),
  confirmationLinkSent: defineMessage<{
    readonly currentEmail: MessageValue
    readonly newEmail: MessageValue
    readonly strong: MessageTag
  }>({
    defaultMessage:
      'We sent a confirmation link to <strong>{currentEmail}</strong> (your current address). The change to <strong>{newEmail}</strong> takes effect after you confirm it there and verify the new address.',
  }),
  verificationLinkSent: defineMessage<{
    readonly newEmail: MessageValue
    readonly strong: MessageTag
  }>({
    defaultMessage:
      'We sent a verification link to <strong>{newEmail}</strong>. The change takes effect once you confirm it there.',
  }),
}
