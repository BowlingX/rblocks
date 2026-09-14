import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  continueWith: { defaultMessage: 'Continue with {name}' },
  orContinueWith: { defaultMessage: 'or continue with' },
  signInFailed: {
    defaultMessage:
      'Sign-in with your identity provider failed. Please try again.',
  },
  providerDisabled: { defaultMessage: 'This sign-in method is not available.' },
  noMatchingAccount: {
    defaultMessage:
      'No account matches this identity. Ask an administrator for an invitation.',
  },
  emailDomainNotAllowed: {
    defaultMessage: 'Your email domain is not allowed for this sign-in method.',
  },
  userBanned: { defaultMessage: 'This account is blocked.' },
  identityMismatch: {
    defaultMessage:
      'This identity belongs to a different account. Sign out and try again.',
  },
  emailNotVerified: {
    defaultMessage:
      'Your identity provider has not verified this email address, so it cannot be used to sign in here.',
  },
  passwordSignInDisabled: {
    defaultMessage:
      'Password sign-in is switched off. Continue with an identity provider or a passkey.',
  },
  accountLinked: { defaultMessage: 'Account connected' },
  accountLinkFailed: { defaultMessage: 'Could not connect the account' },
  noSignInMethods: {
    defaultMessage:
      'No sign-in methods are available. Please contact an administrator.',
  },
})
