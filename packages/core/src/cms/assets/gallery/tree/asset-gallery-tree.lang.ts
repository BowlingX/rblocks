import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  uncategorized: { defaultMessage: 'Uncategorized' },
  folders: { defaultMessage: 'Folders' },
  emptyFolders: { defaultMessage: 'Could not load folders.' },
  renameFolder: { defaultMessage: 'Rename' },
  deleteFolder: { defaultMessage: 'Delete' },
  confirmDeleteTitle: { defaultMessage: 'Delete folder {name}?' },
  confirmDeleteDescription: {
    defaultMessage:
      'Its subfolders are removed and assets no longer referenced elsewhere are deleted.',
  },
})
