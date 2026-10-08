import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    symbol: { defaultMessage: 'Symbol' },
  }),
  slotLabel: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Slot: "{name}"',
  }),
}
