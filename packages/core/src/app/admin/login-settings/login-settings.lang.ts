import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Sign-in methods' },
  passwordLabel: { defaultMessage: 'Allow email and password sign-in' },
  passwordDescription: {
    defaultMessage:
      'When off, people sign in through an identity provider or a passkey only, and password resets are refused.',
  },
  blockedTitle: {
    defaultMessage: 'Password sign-in cannot be switched off yet',
  },
  blockerNoProvider: {
    defaultMessage: 'Enable at least one identity provider.',
  },
  blockerNoAdmin: {
    defaultMessage:
      'At least one admin has to connect an account through an enabled provider.',
  },
  save: { defaultMessage: 'Save' },
  saving: { defaultMessage: 'Saving…' },
  saved: { defaultMessage: 'Login settings saved' },
  failed: { defaultMessage: 'The settings could not be saved' },
})
