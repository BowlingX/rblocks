import { fn } from 'storybook/test'

import preview from '#.storybook/preview'
import { defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { JsonForm } from '../json-form.js'

const meta = preview.meta({
  title: 'UI/Form/JSONForm/Numbers',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
})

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
          label: 'Discount',
          description: 'Discount percentage',
          unit: '%',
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
export const WithNumbers = meta.story({
  args: {
    schema: numberForm.jsonSchema,
    uiSchema: numberForm.uiSchema,
    validator: numberForm.validator,
    formData: { quantity: 1, price: 29.99, discount: 0, rating: 4.5 },
    onChange: fn(),
  },
})

const sliderForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'slider',
    props: field.object({
      overlay: field.number({
        label: 'Overlay',
        widget: 'slider',
        min: 0,
        max: 100,
        step: 5,
        unit: '%',
      }),
      columns: field
        .number({ label: 'Columns', widget: 'slider', min: 1, max: 6 })
        .int(),
      blur: field
        .number({ label: 'Blur', widget: 'slider', min: 0, max: 1 })
        .optional(),
    }),
  }),
)

/**
 * Sliders between required bounds; the optional one clears back to empty
 */
export const WithSliders = meta.story({
  args: {
    schema: sliderForm.jsonSchema,
    uiSchema: sliderForm.uiSchema,
    validator: sliderForm.validator,
    formData: { overlay: 40, columns: 3 },
    onChange: fn(),
  },
})
