import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Sign-in methods' },
  passwordLabel: { defaultMessage: 'Allow email and password sign-in' },
  passwordDescription: {
    defaultMessage:
      'When off, people sign in through an identity provider or a passkey only, and password resets are refused.',
  },
  passkeyLabel: { defaultMessage: 'Allow passkeys' },
  passkeyDescription: {
    defaultMessage:
      'When off, passkeys can neither be registered nor used to sign in; existing ones are kept.',
  },
  secondFactorLabel: { defaultMessage: 'Require a second factor' },
  secondFactorDescription: {
    defaultMessage:
      'Accounts with a password must set up an authenticator app or a passkey before they can use the editor. Accounts that only sign in through an identity provider are exempt.',
  },
  secondFactorSelfFirst: {
    defaultMessage:
      'Set up an authenticator app or a passkey for your own account first.',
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
