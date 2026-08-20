import { fn } from 'storybook/test'

import preview from '#.storybook/preview'
import { defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { JsonForm } from '../json-form.js'

const meta = preview.meta({
  title: 'UI/Form/JSONForm/Password',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
})

const passwordForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'changePassword',
    props: field.object({
      currentPassword: field.password({
        label: 'Current password',
        autocomplete: 'current-password',
      }),
      newPassword: field
        .password({
          label: 'New password',
          description: 'Must be at least 8 characters long',
          autocomplete: 'new-password',
        })
        .min(8),
    }),
  }),
)

/**
 * Password fields render as masked inputs via `field.password()`, including
 * autocomplete hints for password managers.
 */
export const Default = meta.story({
  args: {
    schema: passwordForm.jsonSchema,
    uiSchema: passwordForm.uiSchema,
    validator: passwordForm.validator,
    onSubmit: fn(),
  },
})
