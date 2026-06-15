import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  nameLabel: { defaultMessage: 'Name' },
  namePlaceholder: { defaultMessage: 'e.g. MacBook Touch ID' },
  nameDescription: {
    defaultMessage:
      'Give this passkey a name so you can recognize it later. Your browser will then ask you to confirm with your authenticator.',
  },
  createFailed: {
    defaultMessage:
      'The passkey could not be created. Your browser may have cancelled the request.',
  },
  timedOutOrCancelled: {
    defaultMessage: 'The request timed out or was cancelled. Please try again.',
  },
  alreadyRegistered: {
    defaultMessage:
      'This device is already registered with a passkey for this account.',
  },
  passkeyAdded: { defaultMessage: 'Passkey added' },
  addPasskey: { defaultMessage: 'Add passkey' },
  continueLabel: { defaultMessage: 'Continue' },
})
