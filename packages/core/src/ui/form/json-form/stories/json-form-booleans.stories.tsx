import type { Meta, StoryObj } from '@storybook/react-vite'

import { fn } from 'storybook/test'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '#schema'

import { JsonForm } from '../json-form.js'

const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JSONForm/Booleans',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof JsonForm>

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
export const WithBooleans: Story = {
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
}
