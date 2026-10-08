import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    collaborators: { defaultMessage: 'Active collaborators' },
  }),
  agentVia: defineMessage<{
    readonly client: MessageValue
    readonly name: MessageValue
  }>({ defaultMessage: '{name} via {client}' }),
  agentUnnamed: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: '{name} via an agent',
  }),
}
