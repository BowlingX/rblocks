import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    signInDisabled: {
      defaultMessage:
        'Passkey sign-in is switched off for this site. Existing passkeys are kept but cannot be used or added right now.',
    },
    unnamedPasskey: { defaultMessage: 'Unnamed passkey' },
    remove: { defaultMessage: 'Remove' },
    confirmRemoveDescription: {
      defaultMessage: 'You can no longer sign in with it.',
    },
    removeFailed: { defaultMessage: 'Could not remove passkey' },
    removed: { defaultMessage: 'Passkey removed' },
    loadFailed: {
      defaultMessage: 'Could not load passkeys. Please try again.',
    },
  }),
  addedDate: defineMessage<{ readonly date: MessageValue }>({
    defaultMessage: 'Added {date}',
  }),
  removePasskey: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Remove passkey {name}',
  }),
  confirmRemoveTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Remove passkey {name}?',
  }),
}
