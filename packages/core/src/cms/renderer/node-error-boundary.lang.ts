import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    hint: {
      defaultMessage:
        'Change its properties to try again, or select it to copy the error details.',
    },
  }),
  title: defineMessage<{ readonly label: MessageValue }>({
    defaultMessage: '{label} could not be rendered',
  }),
}
