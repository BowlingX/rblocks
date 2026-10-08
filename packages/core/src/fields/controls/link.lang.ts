import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    placeholderSingle: { defaultMessage: 'Select a document…' },
    placeholderMultiple: { defaultMessage: 'Select documents…' },
  }),
  missing: defineMessage<{ readonly path: MessageValue }>({
    defaultMessage: '{path} (missing)',
  }),
}
