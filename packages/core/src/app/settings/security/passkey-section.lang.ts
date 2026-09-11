import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  signInDisabled: {
    defaultMessage:
      'Passkey sign-in is switched off for this site. Existing passkeys are kept but cannot be used or added right now.',
  },
  unnamedPasskey: { defaultMessage: 'Unnamed passkey' },
  addedDate: { defaultMessage: 'Added {date}' },
  removePasskey: { defaultMessage: 'Remove passkey {name}' },
  removeFailed: { defaultMessage: 'Could not remove passkey' },
  removed: { defaultMessage: 'Passkey removed' },
  loadFailed: { defaultMessage: 'Could not load passkeys. Please try again.' },
})
