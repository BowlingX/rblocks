import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'New symbol' },
  ariaLabel: { defaultMessage: 'Create symbol' },
  slugConflict: {
    defaultMessage: 'A symbol with slug "{slug}" already exists at this level.',
  },
  createFailed: {
    defaultMessage: 'Could not create the symbol. Please try again.',
  },
})
