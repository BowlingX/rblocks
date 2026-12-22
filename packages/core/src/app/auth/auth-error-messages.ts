import { defineMessages, type IntlShape } from 'react-intl'

import { messageFor } from '#utils/message-for.js'

const authErrorMessages = defineMessages({
  INVALID_PASSWORD: {
    defaultMessage: 'The password you entered is incorrect.',
  },
  INVALID_EMAIL: { defaultMessage: 'That email address is invalid.' },
  INVALID_EMAIL_OR_PASSWORD: {
    defaultMessage: 'The email or password is incorrect.',
  },
  USER_ALREADY_EXISTS: {
    defaultMessage: 'An account with this email already exists.',
  },
  EMAIL_NOT_VERIFIED: {
    defaultMessage: 'Please verify your email address first.',
  },
  PASSWORD_TOO_SHORT: { defaultMessage: 'This password is too short.' },
  PASSWORD_TOO_LONG: { defaultMessage: 'This password is too long.' },
  INVALID_TOKEN: { defaultMessage: 'This link is invalid or has expired.' },
  SESSION_NOT_FRESH: {
    defaultMessage: 'Please confirm it’s you to continue.',
  },
  PASSKEY_NOT_FOUND: {
    defaultMessage: 'This passkey isn’t registered for any account.',
  },
  PASSKEY_SIGN_IN_DISABLED: {
    defaultMessage: 'Passkey sign-in is switched off.',
  },
  PASSKEY_REQUIRED: {
    defaultMessage:
      'Your password alone is not enough. Sign in with your passkey.',
  },
  LAST_SIGN_IN_METHOD: {
    defaultMessage: 'This passkey is your last way to sign in.',
  },
  NETWORK_ERROR: {
    defaultMessage:
      'The server could not be reached. Check your connection and try again.',
  },
})

export function authMessageFor(code: string | undefined) {
  return messageFor(authErrorMessages, code)
}

interface AuthClientError {
  code?: string
  message?: string
  statusText?: string
}

/** The `code` of a better-auth client result's error; its types leave `code` out although the server always sends one. */
export function authErrorCode(result: { error?: unknown } | null | undefined) {
  return (result?.error as AuthClientError | null | undefined)?.code
}

/** Turns a better-auth `{ error }` result into a throwable carrying the user-facing message. */
export function toAuthError(intl: IntlShape, error: AuthClientError) {
  const known = authMessageFor(error.code)
  return new Error(
    known ? intl.formatMessage(known) : error.message || error.statusText || '',
  )
}
