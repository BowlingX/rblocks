import { expect, userEvent, waitFor, within } from 'storybook/test'
import * as z from 'zod'

import preview from '#.storybook/preview'
import { defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { JsonForm } from '../json-form.js'

const meta = preview.meta({
  title: 'UI/Form/JSONForm/Validation',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
})

const unionSchema = defineComponent({
  type: 'test',
  props: field.object({
    content: field.discriminatedUnion(
      'variant',
      [
        z.object({
          variant: z.literal('text'),
          title: field.string({ label: 'Title' }),
          body: field.string({ label: 'Body' }),
        }),
        z.object({
          variant: z.literal('image'),
          src: field.string({ label: 'Image URL' }),
          alt: field.string({ label: 'Alt Text' }),
        }),
      ],
      {
        label: 'Content',
        discriminatorLabel: 'Type',
        optionLabels: {
          text: 'Text Block',
          image: 'Image Block',
        },
      },
    ),
  }),
})

const { jsonSchema, uiSchema, validator } =
  componentSchemaToFormSchemaProps(unionSchema)

/** A field shows its error once it was changed and left; focusing it and typing elsewhere does not, and a valid value clears it at once. */
export const DiscriminatedUnionValidation = meta.story({
  args: {
    schema: jsonSchema,
    uiSchema,
    validator,
    formData: {},
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await userEvent.click(await canvas.findByRole('combobox'))
    await userEvent.click(
      await body.findByRole('option', { name: 'Text Block' }),
    )

    const titleInput = await canvas.findByRole('textbox', { name: 'Title' })
    const bodyInput = canvas.getByRole('textbox', { name: 'Body' })
    const getTitleLabel = () => canvas.getByText('Title').closest('label')

    await userEvent.click(titleInput)
    await userEvent.type(bodyInput, 'World')
    await expect(getTitleLabel()).not.toHaveAttribute('data-invalid')

    await userEvent.type(titleInput, 'x')
    await userEvent.clear(titleInput)
    await userEvent.tab()
    await waitFor(() => {
      expect(getTitleLabel()).toHaveAttribute('data-invalid')
    })

    await userEvent.type(titleInput, 'Hello')
    await waitFor(() => {
      expect(getTitleLabel()).not.toHaveAttribute('data-invalid')
    })
    await waitFor(() => {
      expect(
        canvasElement.querySelector('[aria-label="Error message"]'),
      ).not.toBeInTheDocument()
    })
  },
})

const nameSchema = defineComponent({
  type: 'root-error',
  props: field.object({ name: field.string({ label: 'Name' }) }),
})

const nameForm = componentSchemaToFormSchemaProps(nameSchema)

/** Errors without a field path render as an alert inside the form. */
const rootErrorArgs = {
  schema: nameForm.jsonSchema,
  uiSchema: nameForm.uiSchema,
  validator: nameForm.validator,
  formData: { name: 'Acme' },
  extraErrors: { __errors: ['The server rejected this form.'] },
}

export const RootExtraError = meta.story({
  args: rootErrorArgs,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('The server rejected this form.'),
    ).toBeVisible()
  },
})

/** With `rootErrorsPlacement: 'above'` the alert sits above the panel, e.g. inside dialogs. */
export const RootExtraErrorAbove = meta.story({
  args: {
    ...rootErrorArgs,
    formContext: { rootErrorsPlacement: 'above' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const alert = await canvas.findByText('The server rejected this form.')
    const heading = canvas.getByText('Properties')
    await expect(
      alert.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  },
})
