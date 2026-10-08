import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    requestFailed: {
      defaultMessage: 'Could not send the reset email. Please try again.',
    },
  }),
  resetLinkSent: defineMessage<{ readonly email: MessageValue }>({
    defaultMessage: 'Reset link sent to {email}',
  }),
}
