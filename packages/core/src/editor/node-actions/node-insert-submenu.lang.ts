import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    insert: { defaultMessage: 'Insert' },
    before: { defaultMessage: 'Before…' },
    after: { defaultMessage: 'After…' },
    inside: { defaultMessage: 'Inside…' },
  }),
  insideSlot: defineMessage<{ readonly slot: MessageValue }>({
    defaultMessage: 'Inside {slot}…',
  }),
}
