import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  publishChanges: { defaultMessage: 'Publish changes' },
  restoreFailed: {
    defaultMessage: 'Could not restore this item. It may need a new slug.',
  },
  confirmRestoreTitle: { defaultMessage: 'Restore {name}?' },
  confirmRestoreDescription: {
    defaultMessage: 'The pending delete is undone.',
  },
})
