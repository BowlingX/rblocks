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

const mediaUnionSchema = defineComponent({
  type: 'test',
  props: field.object({
    media: field.discriminatedUnion(
      'type',
      [
        field.object({
          type: z.literal('image'),
          src: field.string({ label: 'Image URL' }),
          alt: field.string({ label: 'Alt Text' }),
        }),
        field.object({
          type: z.literal('video'),
          src: field.string({ label: 'Video URL' }),
          autoplay: field.boolean({ label: 'Autoplay' }),
        }),
      ],
      {
        label: 'Media',
        discriminatorLabel: 'Media Type',
        optionLabels: { image: 'Image', video: 'Video' },
      },
    ),
  }),
})

const { jsonSchema, uiSchema } =
  componentSchemaToFormSchemaProps(mediaUnionSchema)

/**
 * When switching to a variant that has a boolean field, the boolean should be
 * initialized with a default value so the form is immediately valid without
 * requiring the user to toggle it first.
 *
 * 1. Select "Video" — the Autoplay boolean field appears
 * 2. Fill in the required Video URL field
 * 3. Assert: no validation errors should remain (the boolean was auto-initialized)
 */
export const BooleanFieldInitializedOnBranchSwitch: Story = {
  args: {
    schema: jsonSchema,
    uiSchema,
    formData: {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() => {
      expect(canvas.getByText('Media Type')).toBeInTheDocument()
    })

    const typeSelect = canvas.getByRole('combobox')
    await userEvent.click(typeSelect)
    const videoOption = await body.findByRole('option', { name: 'Video' })
    await userEvent.click(videoOption)

    await waitFor(() => {
      expect(canvas.getByText('Autoplay')).toBeInTheDocument()
    })

    const srcInput = await canvas.findByRole('textbox', { name: 'Video URL' })
    await userEvent.click(srcInput)
    await userEvent.type(srcInput, 'https://example.com/video.mp4')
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
 * When variants share a field name (e.g. both have `src`), switching variants
 * must update the label. "Image URL" should become "Video URL" and vice versa.
 */
export const SharedFieldNameLabelUpdate: Story = {
  args: {
    schema: jsonSchema,
    uiSchema,
    formData: {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() => {
      expect(canvas.getByText('Media Type')).toBeInTheDocument()
    })

    const typeSelect = canvas.getByRole('combobox')

    await userEvent.click(typeSelect)
    const imageOption = await body.findByRole('option', { name: 'Image' })
    await userEvent.click(imageOption)

    await waitFor(() => {
      expect(canvas.getByText('Image URL')).toBeInTheDocument()
      expect(canvas.getByText('Alt Text')).toBeInTheDocument()
    })

    await userEvent.click(typeSelect)
    const videoOption = await body.findByRole('option', { name: 'Video' })
    await userEvent.click(videoOption)

    await waitFor(() => {
      expect(canvas.getByText('Video URL')).toBeInTheDocument()
      expect(canvas.getByText('Autoplay')).toBeInTheDocument()
    })

    expect(canvas.queryByText('Image URL')).not.toBeInTheDocument()
    expect(canvas.queryByText('Alt Text')).not.toBeInTheDocument()
  },
}
