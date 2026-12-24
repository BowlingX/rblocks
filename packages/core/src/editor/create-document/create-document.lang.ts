import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    slugPlaceholder: { defaultMessage: 'auto-generated' },
    slugHomepagePlaceholder: { defaultMessage: 'empty creates the homepage' },
    startLabel: { defaultMessage: 'Start from' },
    startRequired: { defaultMessage: 'Choose what to start from.' },
    blank: { defaultMessage: 'Blank' },
    templates: { defaultMessage: 'Templates' },
  }),
  slugTaken: defineMessage<{
    readonly name: MessageValue
    readonly path: MessageValue
  }>({ defaultMessage: '“{name}” already uses {path}' }),
  propertiesTitle: defineMessage<{ readonly type: MessageValue }>({
    defaultMessage: '{type} properties',
  }),
}
