import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    uncategorized: { defaultMessage: 'Uncategorized' },
    folders: { defaultMessage: 'Folders' },
    emptyFolders: { defaultMessage: 'Could not load folders.' },
    renameFolder: { defaultMessage: 'Rename' },
    deleteFolder: { defaultMessage: 'Delete' },
    confirmDeleteDescription: {
      defaultMessage:
        'Its subfolders are removed and assets no longer referenced elsewhere are deleted.',
    },
  }),
  confirmDeleteTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Delete folder {name}?',
  }),
}
