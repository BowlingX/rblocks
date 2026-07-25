import { type MessageDescriptor, defineMessages } from 'react-intl'

const authErrorMessages: Record<string, MessageDescriptor> = defineMessages({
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
    defaultMessage: 'Please confirm your password to continue.',
  },
})

export function authMessageFor(code: string | undefined) {
  return code ? authErrorMessages[code] : undefined
}
