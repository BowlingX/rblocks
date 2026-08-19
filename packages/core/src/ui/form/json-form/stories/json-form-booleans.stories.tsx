import { fn } from 'storybook/test'

import preview from '#.storybook/preview'
import { defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { JsonForm } from '../json-form.js'

const meta = preview.meta({
  title: 'UI/Form/JSONForm/Booleans',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
})

const booleanForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'boolean',
    props: field.object({
      emailNotifications: field.boolean({
        label: 'Email Notifications',
        description: 'Receive updates via email',
      }),
      pushNotifications: field.boolean({
        label: 'Push Notifications',
        description: 'Receive push notifications on your device',
      }),
      smsNotifications: field.boolean({
        label: 'SMS Notifications',
        description: 'Receive text message alerts',
      }),
      marketingEmails: field.boolean({
        label: 'Marketing Emails',
        description: 'Receive promotional content and offers',
      }),
    }),
  }),
)

/**
 * Form with switch toggles for boolean fields
 */
export const WithBooleans = meta.story({
  args: {
    schema: booleanForm.jsonSchema,
    uiSchema: booleanForm.uiSchema,
    validator: booleanForm.validator,
    formData: {
      emailNotifications: true,
      pushNotifications: true,
      smsNotifications: false,
      marketingEmails: false,
    },
    onChange: fn(),
  },
})
