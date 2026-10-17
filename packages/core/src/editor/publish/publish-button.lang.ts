import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    publishChanges: { defaultMessage: 'Publish changes' },
    confirmRestoreDescription: {
      defaultMessage: 'The pending delete is undone.',
    },
  }),
  confirmRestoreTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Restore {name}?',
  }),
}
