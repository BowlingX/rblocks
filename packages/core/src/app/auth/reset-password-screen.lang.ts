import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    resetPasswordTitle: { defaultMessage: 'Reset your password' },
    inviteWelcome: {
      defaultMessage:
        'Welcome! Choose how you want to sign in to finish setting up your account.',
    },
    setUpAccountTitle: { defaultMessage: 'Set up your account' },
    resetInvalid: {
      defaultMessage:
        'This reset link is invalid or has expired. Please request a new one.',
    },
    inviteInvalid: {
      defaultMessage:
        'This invitation link is invalid or has expired. Ask an administrator to send a new invitation.',
    },
    setPasswordTitle: { defaultMessage: 'Set your password' },
    resetDone: {
      defaultMessage:
        'Your password has been changed and you’ve been signed out on all devices. Sign in with your new password.',
    },
    resetFailed: {
      defaultMessage: 'Could not reset the password. Please try again.',
    },
  }),
  inviteSignedIn: defineMessage<{ readonly email: MessageValue }>({
    defaultMessage:
      'You are signed in as {email}. Sign out to accept this invitation.',
  }),
}
