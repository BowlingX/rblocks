import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  parentTitle: { defaultMessage: 'Choose a location' },
  slugTitle: { defaultMessage: 'Choose a new slug' },
  errorTitle: { defaultMessage: 'Couldn’t restore' },
  rootOption: { defaultMessage: 'Top level' },
  symbolUnsupported: {
    defaultMessage:
      'Restoring a symbol whose parent was removed isn’t supported yet.',
  },
  loadingTree: { defaultMessage: 'Loading…' },
  restore: { defaultMessage: 'Restore' },
  restoring: { defaultMessage: 'Restoring…' },
  cancel: { defaultMessage: 'Cancel' },
  close: { defaultMessage: 'Close' },
  untitled: { defaultMessage: 'Untitled' },
})
