import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  changePassword: { defaultMessage: 'Change password' },
  passwordChanged: { defaultMessage: 'Password changed' },
  currentPasswordIncorrect: {
    defaultMessage: 'Your current password is incorrect.',
  },
  changeFailed: {
    defaultMessage: 'Could not change the password. Please try again.',
  },
  changing: { defaultMessage: 'Changing…' },
})
