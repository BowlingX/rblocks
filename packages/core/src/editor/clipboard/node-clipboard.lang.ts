import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  copied: { defaultMessage: 'Copied “{name}”' },
  cut: { defaultMessage: 'Cut “{name}”' },
  ready: {
    defaultMessage:
      '{count, plural, one {# component} other {# components}}. Press {keys} to paste.',
  },
  notKept: {
    defaultMessage: 'Too large to keep after a reload. Press {keys} to paste.',
  },
  clear: { defaultMessage: 'Clear' },
  cannotPaste: { defaultMessage: '“{name}” cannot be pasted here' },
})
