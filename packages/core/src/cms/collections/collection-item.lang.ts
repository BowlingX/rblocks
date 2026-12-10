import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  formLabel: { defaultMessage: 'Item fields' },
  save: { defaultMessage: 'Save' },
  saving: { defaultMessage: 'Saving…' },
  create: { defaultMessage: 'Create' },
  creating: { defaultMessage: 'Creating…' },
  reset: { defaultMessage: 'Reset' },
  saveFailed: { defaultMessage: 'Could not save the item' },
  reload: { defaultMessage: 'Reload item' },
  notFound: { defaultMessage: 'This item no longer exists.' },
  deletedTitle: { defaultMessage: 'This item is deleted' },
  deletedDescription: {
    defaultMessage: 'Restore it to edit it again.',
  },
  restore: { defaultMessage: 'Restore' },
  deletePermanently: { defaultMessage: 'Delete permanently' },
})
