import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    machine: { defaultMessage: 'Machine client' },
  }),
  machineName: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: '{name} (machine client)',
  }),
  via: defineMessage<{ readonly client: MessageValue }>({
    defaultMessage: 'via {client}',
  }),
}
