import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    or: { defaultMessage: 'or' },
    signInFailed: {
      defaultMessage:
        'Sign-in with your identity provider failed. Please try again.',
    },
    providerDisabled: {
      defaultMessage: 'This sign-in method is not available.',
    },
    noMatchingAccount: {
      defaultMessage:
        'No account matches this identity. Ask an administrator for an invitation.',
    },
    emailDomainNotAllowed: {
      defaultMessage:
        'Your email domain is not allowed for this sign-in method.',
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
  }),
  continueWith: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Continue with {name}',
  }),
}
