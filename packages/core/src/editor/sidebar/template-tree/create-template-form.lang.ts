import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    title: { defaultMessage: 'New template' },
    ariaLabel: { defaultMessage: 'Create template' },
    createFailed: {
      defaultMessage: 'Could not create the template. Please try again.',
    },
  }),
  slugConflict: defineMessage<{ readonly slug: MessageValue }>({
    defaultMessage:
      'A template with slug "{slug}" already exists at this level.',
  }),
}
