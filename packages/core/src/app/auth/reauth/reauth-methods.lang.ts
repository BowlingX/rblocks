import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    chooseTitle: { defaultMessage: 'How do you want to confirm?' },
    chooseAnother: { defaultMessage: 'Use another way to confirm' },
    passwordOption: { defaultMessage: 'Enter your password' },
    passkeyOption: { defaultMessage: 'Use a passkey' },
    passkeyTitle: { defaultMessage: 'Confirm with a passkey' },
    passkeyDescription: {
      defaultMessage:
        'Your browser will ask you to confirm with the authenticator you registered.',
    },
    passkeyRunning: { defaultMessage: 'Waiting for your authenticator…' },
    passkeyFailed: {
      defaultMessage: 'The passkey could not be verified. Please try again.',
    },
    popupBlocked: {
      defaultMessage:
        'Your browser blocked the sign-in window. Allow pop-ups for this site, then try again.',
    },
    wrongAccountTitle: { defaultMessage: 'You signed in as someone else' },
    wrongAccountDescription: {
      defaultMessage:
        'That identity belongs to a different account, so you are now signed in as that account. Sign in again to continue.',
    },
    unavailableTitle: { defaultMessage: 'You cannot confirm right now' },
    unavailableDescription: {
      defaultMessage:
        'This account has no way left to confirm your identity. Sign in again to continue.',
    },
    signInAgain: { defaultMessage: 'Sign in again' },
    loadFailedTitle: { defaultMessage: 'Could not check your sign-in methods' },
    loadFailedDescription: {
      defaultMessage:
        'Your sign-in methods could not be loaded. Check your connection and try again.',
    },
  }),
  providerOption: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Continue with {name}',
  }),
  providerTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Confirm with {name}',
  }),
  providerDescription: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage:
      'A window opens so you can sign in with {name} again. This page stays open.',
  }),
  providerRunning: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Waiting for {name}…',
  }),
}
