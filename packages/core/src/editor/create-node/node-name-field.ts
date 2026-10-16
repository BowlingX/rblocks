import type { IntlShape, TypedMessageDescriptor } from 'react-intl'

import { field } from '#schema'

import { messages } from './node-name-field.lang.js'

export type NameFieldMessages = Record<
  keyof typeof messages,
  TypedMessageDescriptor
>

/** Required name field; `overrides` replace the default label, placeholder or required message. */
export function nodeNameField(
  intl: IntlShape,
  overrides?: Partial<NameFieldMessages>,
) {
  const { nameLabel, namePlaceholder, nameRequired } = {
    ...messages,
    ...overrides,
  }
  return field
    .string({
      label: intl.formatMessage(nameLabel),
      placeholder: intl.formatMessage(namePlaceholder),
    })
    .min(1, { message: intl.formatMessage(nameRequired) })
    .regex(/\S/u, { message: intl.formatMessage(nameRequired) })
}
