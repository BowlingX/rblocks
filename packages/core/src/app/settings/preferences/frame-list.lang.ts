import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    reset: { defaultMessage: 'Reset to default' },
  }),
  removeViewport: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Remove {name}',
  }),
}
