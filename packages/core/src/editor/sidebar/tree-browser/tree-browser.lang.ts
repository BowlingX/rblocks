import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    nodeActions: { defaultMessage: 'Node actions' },
    untitled: { defaultMessage: 'Untitled' },
    homepage: { defaultMessage: 'Homepage' },
    deleteNode: { defaultMessage: 'Delete' },
    confirmDeleteDescription: {
      defaultMessage:
        'It moves to the trash together with its children and can be restored from there.',
    },
  }),
  confirmDeleteTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Delete {name}?',
  }),
}
