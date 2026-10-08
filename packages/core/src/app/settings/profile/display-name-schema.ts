import { type IntlShape } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { MAX_DISPLAY_NAME_LENGTH } from '#auth-actions'
import { type PropsOf, defineComponent, field } from '#schema'

import { messages } from './profile.lang.js'

function createDisplayNameDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'displayName',
    props: field.object({
      name: field
        .string({
          label: intl.formatMessage(messages.displayName),
          description: intl.formatMessage(messages.displayNameDescription),
          autocomplete: 'name',
          labelPosition: 'top',
        })
        .min(1, { message: intl.formatMessage(messages.displayNameRequired) })
        .max(MAX_DISPLAY_NAME_LENGTH, {
          message: intl.formatMessage(messages.displayNameLength, {
            max: MAX_DISPLAY_NAME_LENGTH,
          }),
        }),
    }),
  })
}

export function useDisplayNameSchemaProps() {
  return useFormSchemaProps(createDisplayNameDefinition)
}

export type DisplayNameFormData = PropsOf<
  ReturnType<typeof createDisplayNameDefinition>
>
