import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  consentFailed: {
    defaultMessage:
      'We could not complete this authorization. Please try again.',
  },
  invalidRequest: {
    defaultMessage:
      'This authorization link is invalid or has expired. Start again from the application you want to connect.',
  },
})
