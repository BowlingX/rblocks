import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    title: { defaultMessage: 'New document' },
    ariaLabel: { defaultMessage: 'Create document' },
    createFailed: {
      defaultMessage: 'Could not create the document. Please try again.',
    },
  }),
  slugConflict: defineMessage<{ readonly slug: MessageValue }>({
    defaultMessage:
      'A document with slug "{slug}" already exists at this level.',
  }),
}
