import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  nodeActions: { defaultMessage: 'Node actions' },
  untitled: { defaultMessage: 'Untitled' },
  homepage: { defaultMessage: 'Homepage' },
  deleteNode: { defaultMessage: 'Delete' },
  confirmDeleteTitle: { defaultMessage: 'Delete {name}?' },
  confirmDeleteDescription: {
    defaultMessage:
      'It moves to the trash together with its children and can be restored from there.',
  },
})
