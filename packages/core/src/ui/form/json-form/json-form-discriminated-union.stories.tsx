import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { z } from 'zod'
import { componentSchemaToJsonSchema } from '#schema'
import { defineComponent, field } from '#schema/cms'
import { JsonForm } from './json-form'

const meta: Meta<typeof JsonForm> = {
  title: 'Forms/JSONForm/DiscriminatedUnion',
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

const { jsonSchema, uiSchema } = componentSchemaToJsonSchema(mediaUnionSchema)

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
