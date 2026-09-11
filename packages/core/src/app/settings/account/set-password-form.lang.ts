import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  setPassword: { defaultMessage: 'Set a password' },
  setting: { defaultMessage: 'Setting…' },
  notice: {
    defaultMessage:
      'You sign in with an identity provider. Add a password so you can also sign in with your email address.',
  },
  passwordSet: { defaultMessage: 'Password set' },
  setFailed: {
    defaultMessage: 'The password could not be set. Please try again.',
  },
})
