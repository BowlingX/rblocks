import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'New folder' },
  ariaLabel: { defaultMessage: 'Create folder' },
  nameLabel: { defaultMessage: 'Name' },
  namePlaceholder: { defaultMessage: 'Untitled folder' },
  nameRequired: { defaultMessage: 'Please enter a name.' },
  parentLabel: { defaultMessage: 'Location' },
  nameConflict: {
    defaultMessage: 'A folder with this name already exists at this level.',
  },
  createFailed: {
    defaultMessage: 'Could not create the folder. Please try again.',
  },
})
