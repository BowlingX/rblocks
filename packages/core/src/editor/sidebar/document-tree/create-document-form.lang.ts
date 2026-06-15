import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'New document' },
  ariaLabel: { defaultMessage: 'Create document' },
  slugConflict: {
    defaultMessage:
      'A document with slug "{slug}" already exists at this level.',
  },
  createFailed: {
    defaultMessage: 'Could not create the document. Please try again.',
  },
})
