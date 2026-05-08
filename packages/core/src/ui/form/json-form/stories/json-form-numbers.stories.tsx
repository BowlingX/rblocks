import type { Meta, StoryObj } from '@storybook/react-vite'

import { fn } from 'storybook/test'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '#schema'

import { JsonForm } from '../json-form.js'

const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JSONForm/Numbers',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof JsonForm>

const numberForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'number',
    props: field.object({
      quantity: field
        .number({
          label: 'Quantity',
          description: 'Number of items',
        })
        .min(1)
        .max(100),
      price: field
        .number({
          label: 'Price',
          description: 'Price per unit',
        })
        .multipleOf(0.01)
        .min(0),
      discount: field
        .number({
          label: 'Discount (%)',
          description: 'Discount percentage',
        })
        .max(100),
      rating: field
        .number({
          label: 'Rating',
          description: 'Product rating (0-5)',
        })
        .multipleOf(0.5)
        .min(0)
        .max(5),
    }),
  }),
)

/**
 * Form with number fields for numeric inputs
 */
export const WithNumbers: Story = {
  args: {
    schema: numberForm.jsonSchema,
    uiSchema: numberForm.uiSchema,
    validator: numberForm.validator,
    formData: { quantity: 1, price: 29.99, discount: 0, rating: 4.5 },
    onChange: fn(),
  },
}
