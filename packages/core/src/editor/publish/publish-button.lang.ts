import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    publishChanges: { defaultMessage: 'Publish changes' },
    restoreFailed: {
      defaultMessage: 'Could not restore this item. It may need a new slug.',
    },
    confirmRestoreDescription: {
      defaultMessage: 'The pending delete is undone.',
    },
  }),
  confirmRestoreTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Restore {name}?',
  }),
}
