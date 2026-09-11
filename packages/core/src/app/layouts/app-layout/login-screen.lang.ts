import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  invalidCredentials: { defaultMessage: 'Invalid credentials' },
  inviteWelcome: { defaultMessage: 'Welcome! Sign in to get started.' },
  inviteWelcomeProviders: {
    defaultMessage:
      'Welcome! Sign in with one of the providers below to finish setting up your account.',
  },
  passkeyFailed: {
    defaultMessage: 'Passkey sign-in failed. Please try again.',
  },
  totpFailed: { defaultMessage: 'That code didn’t work. Please try again.' },
  backupCodeFailed: {
    defaultMessage: 'That backup code didn’t work. Please try again.',
  },
  resetRequestFailed: {
    defaultMessage: 'Could not send the reset email. Please try again.',
  },
})
