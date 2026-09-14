import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Secure your account' },
  intro: {
    defaultMessage:
      'This site requires a second factor for accounts with a password. Set one up to continue.',
  },
  authenticatorApp: { defaultMessage: 'Set up an authenticator app' },
  passkey: { defaultMessage: 'Add a passkey' },
  signOut: { defaultMessage: 'Sign out' },
})
