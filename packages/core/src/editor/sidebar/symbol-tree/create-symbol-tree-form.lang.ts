import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    title: { defaultMessage: 'New symbol' },
    ariaLabel: { defaultMessage: 'Create symbol' },
    createFailed: {
      defaultMessage: 'Could not create the symbol. Please try again.',
    },
  }),
  slugConflict: defineMessage<{ readonly slug: MessageValue }>({
    defaultMessage: 'A symbol with slug "{slug}" already exists at this level.',
  }),
}
