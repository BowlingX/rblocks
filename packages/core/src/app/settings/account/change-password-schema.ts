import { type IntlShape } from 'react-intl'

import { newPasswordField } from '#app/auth/new-password-field.js'
import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { type PropsOf, defineComponent, field } from '#schema'

import { messages } from './change-password-schema.lang.js'

function createChangePasswordDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'changePassword',
    props: field.object({
      currentPassword: field
        .password({
          label: intl.formatMessage(messages.currentPasswordLabel),
          autocomplete: 'current-password',
          labelPosition: 'top',
        })
        .min(1, {
          message: intl.formatMessage(messages.currentPasswordRequired),
        }),
      newPassword: newPasswordField(intl, { labelPosition: 'top' }),
      revokeOtherSessions: field.boolean({
        label: intl.formatMessage(messages.revokeOtherSessionsLabel),
        labelPosition: 'top',
      }),
    }),
  })
}

export function useChangePasswordSchemaProps() {
  return useFormSchemaProps(createChangePasswordDefinition)
}

export type ChangePasswordFormData = PropsOf<
  ReturnType<typeof createChangePasswordDefinition>
>
