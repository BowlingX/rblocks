import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'New template' },
  ariaLabel: { defaultMessage: 'Create template' },
  slugConflict: {
    defaultMessage:
      'A template with slug "{slug}" already exists at this level.',
  },
  createFailed: {
    defaultMessage: 'Could not create the template. Please try again.',
  },
})
