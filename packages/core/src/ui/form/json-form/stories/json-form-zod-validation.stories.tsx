// fallow-ignore-file code-duplication
// demo min/max refine pairs with the docs cross-field example

import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '#schema'

import { JsonForm } from '../json-form.js'

const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JSONForm/ZodValidation',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof JsonForm>

const minLengthSchema = defineComponent({
  type: 'test',
  props: field.object({
    name: field.string({ label: 'Name' }).min(3),
    code: field.string({ label: 'Code' }).regex(/^[A-Z]{3}$/, {
      message: 'Must be exactly 3 uppercase letters',
    }),
  }),
})

const minLengthForm = componentSchemaToFormSchemaProps(minLengthSchema)

export const StringFormatValidation: Story = {
  args: {
    schema: minLengthForm.jsonSchema,
    uiSchema: minLengthForm.uiSchema,
    customValidate: minLengthForm.validate,
    formData: {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const nameInput = canvas.getByRole('textbox', { name: 'Name' })
    await userEvent.click(nameInput)
    await userEvent.type(nameInput, 'AB')
    await userEvent.tab()

    await waitFor(() => {
      expect(canvas.getByText('Name').closest('label')).toHaveAttribute(
        'data-invalid',
      )
    })

    await userEvent.clear(nameInput)
    await userEvent.type(nameInput, 'Alice')
    await userEvent.tab()

    await waitFor(() => {
      expect(canvas.getByText('Name').closest('label')).not.toHaveAttribute(
        'data-invalid',
      )
    })

    const codeInput = canvas.getByRole('textbox', { name: 'Code' })
    await userEvent.click(codeInput)
    await userEvent.type(codeInput, 'abc')
    await userEvent.tab()

    await waitFor(() => {
      expect(canvas.getByText('Code').closest('label')).toHaveAttribute(
        'data-invalid',
      )
    })

    await userEvent.clear(codeInput)
    await userEvent.type(codeInput, 'ABC')
    await userEvent.tab()

    await waitFor(() => {
      expect(canvas.getByText('Code').closest('label')).not.toHaveAttribute(
        'data-invalid',
      )
    })
  },
}

const crossFieldSchema = defineComponent({
  type: 'test',
  props: field
    .object({
      min: field.number({ label: 'Min' }),
      max: field.number({ label: 'Max' }),
    })
    .refine((data) => data.max > data.min, {
      message: 'Max must be greater than min',
      path: ['max'],
    }),
})

const crossFieldForm = componentSchemaToFormSchemaProps(crossFieldSchema)

export const CrossFieldValidation: Story = {
  args: {
    schema: crossFieldForm.jsonSchema,
    uiSchema: crossFieldForm.uiSchema,
    customValidate: crossFieldForm.validate,
    formData: { min: 10, max: 20 },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const maxInput = canvas.getByRole('textbox', { name: 'Max' })
    await userEvent.clear(maxInput)
    await userEvent.type(maxInput, '5')
    await userEvent.tab()

    await waitFor(() => {
      expect(canvas.getByText('Max').closest('label')).toHaveAttribute(
        'data-invalid',
      )
    })

    await userEvent.clear(maxInput)
    await userEvent.type(maxInput, '20')
    await userEvent.tab()

    await waitFor(() => {
      expect(canvas.getByText('Max').closest('label')).not.toHaveAttribute(
        'data-invalid',
      )
    })
  },
}
