import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, userEvent, waitFor, within } from 'storybook/test'
import { z } from 'zod'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '#schema'

import { JsonForm } from '../json-form.js'

const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JSONForm/DiscriminatedUnion',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof JsonForm>

const shapeUnionSchema = defineComponent({
  type: 'test',
  props: field.object({
    shape: field.discriminatedUnion(
      'kind',
      [
        field.object({
          kind: z.literal('circle'),
          size: field.string({ label: 'Diameter (px)' }),
          filled: field.boolean({ label: 'Filled' }),
        }),
        field.object({
          kind: z.literal('square'),
          size: field.string({ label: 'Side (px)' }),
          caption: field.string({ label: 'Caption' }),
        }),
      ],
      {
        label: 'Shape',
        discriminatorLabel: 'Shape Kind',
        optionLabels: { circle: 'Circle', square: 'Square' },
      },
    ),
  }),
})

const shapeForm = componentSchemaToFormSchemaProps(shapeUnionSchema)
const shapeArgs = {
  schema: shapeForm.jsonSchema,
  uiSchema: shapeForm.uiSchema,
  validator: shapeForm.validator,
  formData: {},
}

/**
 * When switching to a variant that has a boolean field, the boolean should be
 * initialized with a default value so the form is immediately valid without
 * requiring the user to toggle it first.
 *
 * 1. Select "Circle" — the Filled boolean field appears
 * 2. Fill in the required Diameter (px) field
 * 3. Assert: no validation errors should remain (the boolean was auto-initialized)
 */
async function selectShapeKind(
  canvasElement: HTMLElement,
  optionName: 'Circle' | 'Square',
) {
  const canvas = within(canvasElement)
  const body = within(canvasElement.ownerDocument.body)
  await waitFor(() => {
    expect(canvas.getByText('Shape Kind')).toBeInTheDocument()
  })
  const typeSelect = canvas.getByRole('combobox')
  await userEvent.click(typeSelect)
  const option = await body.findByRole('option', { name: optionName })
  await userEvent.click(option)
  return typeSelect
}

export const BooleanFieldInitializedOnBranchSwitch: Story = {
  args: shapeArgs,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await selectShapeKind(canvasElement, 'Circle')

    await waitFor(() => {
      expect(canvas.getByText('Filled')).toBeInTheDocument()
    })

    const sizeInput = await canvas.findByRole('textbox', {
      name: 'Diameter (px)',
    })
    await userEvent.click(sizeInput)
    await userEvent.type(sizeInput, '128')
    await userEvent.tab()

    await waitFor(() => {
      expect(
        canvasElement.querySelector('[aria-label="Error message"]'),
      ).not.toBeInTheDocument()
    })
  },
}

const booleanDiscriminatorSchema = defineComponent({
  type: 'test',
  props: field.object({
    notifications: field.discriminatedUnion(
      'enabled',
      [
        field.object({
          enabled: z.literal(true),
          email: field.string({ label: 'Email Address' }),
          frequency: field.enum({
            label: 'Frequency',
            options: [
              { value: 'daily', label: 'Daily' },
              { value: 'weekly', label: 'Weekly' },
              { value: 'monthly', label: 'Monthly' },
            ],
          }),
        }),
        z.object({
          enabled: z.literal(false),
        }),
      ],
      { label: 'Notifications', discriminatorLabel: 'Enable notifications' },
    ),
  }),
})

const booleanDiscForm = componentSchemaToFormSchemaProps(
  booleanDiscriminatorSchema,
)

/**
 * Discriminated union with a boolean discriminator.
 * When `enabled` is `true`, additional config fields appear.
 * When `false`, no extra fields are shown.
 */
export const BooleanDiscriminator: Story = {
  args: {
    schema: booleanDiscForm.jsonSchema,
    uiSchema: booleanDiscForm.uiSchema,
    validator: booleanDiscForm.validator,
    formData: { notifications: { enabled: false } },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      expect(canvas.getByRole('switch')).toBeInTheDocument()
    })

    expect(canvas.queryByText('Email Address')).not.toBeInTheDocument()

    const toggle = canvas.getByRole('switch')
    await userEvent.click(toggle)

    await waitFor(() => {
      expect(canvas.getByText('Email Address')).toBeInTheDocument()
      expect(canvas.getByText('Frequency')).toBeInTheDocument()
    })
  },
}

/**
 * When variants share a field name (e.g. both have `size`), switching variants
 * must update the label. "Diameter (px)" should become "Side (px)" and vice versa.
 */
export const SharedFieldNameLabelUpdate: Story = {
  args: shapeArgs,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await selectShapeKind(canvasElement, 'Circle')

    await waitFor(() => {
      expect(canvas.getByText('Diameter (px)')).toBeInTheDocument()
      expect(canvas.getByText('Filled')).toBeInTheDocument()
    })

    await selectShapeKind(canvasElement, 'Square')

    await waitFor(() => {
      expect(canvas.getByText('Side (px)')).toBeInTheDocument()
      expect(canvas.getByText('Caption')).toBeInTheDocument()
    })

    expect(canvas.queryByText('Diameter (px)')).not.toBeInTheDocument()
    expect(canvas.queryByText('Filled')).not.toBeInTheDocument()
  },
}
