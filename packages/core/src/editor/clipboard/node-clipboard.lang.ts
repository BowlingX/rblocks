import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    clear: { defaultMessage: 'Clear' },
  }),
  copied: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Copied “{name}”',
  }),
  cut: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Cut “{name}”',
  }),
  ready: defineMessage<{
    readonly count: number | bigint
    readonly keys: MessageValue
  }>({
    defaultMessage:
      '{count, plural, one {# component} other {# components}}. Press {keys} to paste.',
  }),
  notKept: defineMessage<{ readonly keys: MessageValue }>({
    defaultMessage: 'Too large to keep after a reload. Press {keys} to paste.',
  }),
  cannotPaste: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: '“{name}” cannot be pasted here',
  }),
}
