import { defineMessage, type MessageValue } from 'react-intl'

export const messages = {
  fileTooLarge: defineMessage<{
    readonly max: MessageValue
    readonly name: MessageValue
  }>({
    defaultMessage: '{name} exceeds the maximum size of {max}.',
  }),
  duplicateFile: defineMessage<{ readonly fileName: MessageValue }>({
    defaultMessage: '{fileName} was already added.',
  }),
}
