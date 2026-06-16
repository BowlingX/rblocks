import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Last publish failed' },
  genericReason: {
    defaultMessage:
      'A publish could not be applied and was not retried. Make a change to start a new draft.',
  },
})
