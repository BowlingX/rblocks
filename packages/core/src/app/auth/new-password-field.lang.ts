import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  newPasswordLabel: { defaultMessage: 'New password' },
  newPasswordDescription: { defaultMessage: 'At least 8 characters.' },
  newPasswordTooShort: {
    defaultMessage: 'Password must be at least 8 characters long.',
  },
})
