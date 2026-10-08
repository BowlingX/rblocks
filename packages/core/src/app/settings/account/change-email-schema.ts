import { type IntlShape } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { type PropsOf, defineComponent, field } from '#schema'

import { messages } from './change-email-schema.lang.js'

function createChangeEmailDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'changeEmail',
    props: field.object({
      currentEmail: field.email({
        label: intl.formatMessage(messages.currentEmailLabel),
        readonly: true,
        copy: true,
        labelPosition: 'top',
      }),
      newEmail: field.email({
        label: intl.formatMessage(messages.newEmailLabel),
        description: intl.formatMessage(messages.newEmailDescription),
        autocomplete: 'email',
        labelPosition: 'top',
      }),
    }),
  })
}

export function useChangeEmailSchemaProps() {
  return useFormSchemaProps(createChangeEmailDefinition)
}

export type ChangeEmailFormData = PropsOf<
  ReturnType<typeof createChangeEmailDefinition>
>
