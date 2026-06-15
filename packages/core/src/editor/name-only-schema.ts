import { type IntlShape, type MessageDescriptor } from 'react-intl'

import { defineComponent, field } from '#schema'

interface NameOnlyMessages {
  nameLabel: MessageDescriptor
  namePlaceholder: MessageDescriptor
  nameRequired: MessageDescriptor
}

export function createNameOnlyDefinition<TType extends string>(
  type: TType,
  intl: IntlShape,
  messages: NameOnlyMessages,
) {
  return defineComponent({
    type,
    props: field.object({
      name: field
        .string({
          label: intl.formatMessage(messages.nameLabel),
          placeholder: intl.formatMessage(messages.namePlaceholder),
        })
        .min(1, { message: intl.formatMessage(messages.nameRequired) }),
    }),
  })
}
