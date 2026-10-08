import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    actions: { defaultMessage: 'Actions' },
    expand: { defaultMessage: 'Expand' },
    collapse: { defaultMessage: 'Collapse' },
  }),
  rename: defineMessage<{ readonly label: MessageValue }>({
    defaultMessage: 'Rename {label}',
  }),
}
