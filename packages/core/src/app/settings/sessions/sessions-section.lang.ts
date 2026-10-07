import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  gridLabel: { defaultMessage: 'Active sessions' },
  sessionCount: {
    defaultMessage: '{count, plural, one {# session} other {# sessions}}',
  },
  colDevice: { defaultMessage: 'Device' },
  colIpAddress: { defaultMessage: 'IP address' },
  colLastActive: { defaultMessage: 'Last active' },
  confirmToView: {
    defaultMessage: 'Confirm it’s you to see where you’re signed in.',
  },
  confirmIdentity: { defaultMessage: 'Confirm it’s you' },
  loadFailed: { defaultMessage: 'Your sessions could not be loaded.' },
  thisDevice: { defaultMessage: 'This device' },
  unknownDevice: { defaultMessage: 'Unknown device' },
  browserOnOs: { defaultMessage: '{browser} on {os}' },
  signOut: { defaultMessage: 'Sign out' },
  signOutOthers: { defaultMessage: 'Sign out all other sessions' },
  confirmSignOutTitle: { defaultMessage: 'Sign out {device}?' },
  confirmSignOutDescription: {
    defaultMessage: 'That device has to sign in again.',
  },
  confirmSignOutOthersTitle: { defaultMessage: 'Sign out all other sessions?' },
  confirmSignOutOthersDescription: {
    defaultMessage: 'Every other device has to sign in again.',
  },
  signedOut: { defaultMessage: 'Session signed out' },
  othersSignedOut: { defaultMessage: 'Other sessions signed out' },
  signOutFailed: { defaultMessage: 'Signing out failed' },
})
