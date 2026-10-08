import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    title: { defaultMessage: 'Linked accounts' },
    connect: { defaultMessage: 'Connect' },
    disconnect: { defaultMessage: 'Disconnect' },
    connected: { defaultMessage: 'Connected' },
    notConnected: { defaultMessage: 'Not connected' },
    onlySignInMethod: {
      defaultMessage: 'This is your only way to sign in and cannot be removed.',
    },
    loadFailed: { defaultMessage: 'Could not load your linked accounts.' },
    disconnected: { defaultMessage: 'Account disconnected' },
    confirmDisconnectDescription: {
      defaultMessage: 'You can connect it again later.',
    },
    disconnectFailed: { defaultMessage: 'Could not disconnect the account.' },
    connectFailed: {
      defaultMessage: 'Could not start the sign-in with this provider.',
    },
    passwordSignInOff: {
      defaultMessage:
        'Password sign-in is switched off. You sign in through an identity provider or a passkey, so email address and password cannot be changed here.',
    },
  }),
  confirmDisconnectTitle: defineMessage<{ readonly provider: MessageValue }>({
    defaultMessage: 'Disconnect {provider}?',
  }),
}
