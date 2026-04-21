import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '#schema'

import { JsonForm } from '../json-form.js'

const meta: Meta<typeof JsonForm> = {
  title: 'UI/Form/JSONForm/Combobox',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
}

export default meta

type Story = StoryObj<typeof JsonForm>

const multiSelectForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'multiSelect',
    props: field.object({
      frameworks: field
        .array(
          field.enum({
            options: [
              { value: 'react', label: 'React' },
              { value: 'vue', label: 'Vue' },
              { value: 'svelte', label: 'Svelte' },
              { value: 'angular', label: 'Angular' },
              { value: 'solid', label: 'Solid' },
            ],
          }),
          {
            label: 'Frameworks',
            uniqueItems: true,
            placeholder: 'Select frameworks…',
          },
        )
        .min(1)
        .max(3),
      colors: field.array(
        field.enum({
          options: [
            { value: 'red', label: 'Red' },
            { value: 'green', label: 'Green' },
            { value: 'blue', label: 'Blue' },
            { value: 'yellow', label: 'Yellow' },
          ],
        }),
        {
          label: 'Favorite Colors',
          uniqueItems: true,
          placeholder: 'Pick colors…',
        },
      ),
    }),
  }),
)

/**
 * Form with multi-select dropdown for choosing multiple enum values.
 * Validates that the label renders and selections are reflected in the trigger.
 */
export const WithMultiSelect: Story = {
  args: {
    schema: multiSelectForm.jsonSchema,
    uiSchema: multiSelectForm.uiSchema,
    formData: { frameworks: ['react', 'svelte'], colors: [] },
    onChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      expect(canvas.getByText('Frameworks')).toBeInTheDocument()
    })

    const frameworksLabel = canvas.getByText('Frameworks')
    const frameworksField = frameworksLabel.closest('div')
    expect(frameworksField).toBeInTheDocument()
    const trigger = within(frameworksField as HTMLElement).getByRole('combobox')
    expect(trigger).toHaveTextContent('React')
    expect(trigger).toHaveTextContent('Svelte')

    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(trigger)

    const angularOption = await body.findByRole('option', { name: 'Angular' })
    await userEvent.click(angularOption)

    await waitFor(() => {
      expect(trigger).toHaveTextContent('Angular')
    })
  },
}

const comboboxEnumForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'comboboxEnum',
    props: field.object({
      country: field.enum({
        label: 'Country',
        description: 'Select your country',
        widget: 'combobox',
        placeholder: 'Search countries…',
        options: [
          { value: 'us', label: 'United States' },
          { value: 'gb', label: 'United Kingdom' },
          { value: 'de', label: 'Germany' },
          { value: 'fr', label: 'France' },
          { value: 'es', label: 'Spain' },
          { value: 'it', label: 'Italy' },
          { value: 'jp', label: 'Japan' },
          { value: 'kr', label: 'South Korea' },
          { value: 'br', label: 'Brazil' },
          { value: 'au', label: 'Australia' },
        ],
      }),
      language: field
        .enum({
          label: 'Language',
          widget: 'combobox',
          placeholder: 'Search languages…',
          options: [
            { value: 'en', label: 'English' },
            { value: 'de', label: 'German' },
            { value: 'fr', label: 'French' },
            { value: 'es', label: 'Spanish' },
            { value: 'it', label: 'Italian' },
            { value: 'ja', label: 'Japanese' },
          ],
        })
        .optional(),
    }),
  }),
)

/**
 * Form with combobox widgets for searchable enum dropdowns
 */
export const WithCombobox: Story = {
  args: {
    schema: comboboxEnumForm.jsonSchema,
    uiSchema: comboboxEnumForm.uiSchema,
    formData: { country: 'de' },
    onChange: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await waitFor(() => {
      expect(canvas.getByText('Country')).toBeInTheDocument()
    })

    const inputs = canvas.getAllByRole('combobox')
    const countryInput = inputs[0]!

    await waitFor(() => {
      expect(countryInput).toHaveValue('Germany')
    })

    await userEvent.clear(countryInput)
    await userEvent.type(countryInput, 'jap')

    const body = within(canvasElement.ownerDocument.body)
    await waitFor(() => {
      expect(body.getByRole('option', { name: 'Japan' })).toBeInTheDocument()
    })

    await userEvent.click(body.getByRole('option', { name: 'Japan' }))

    await waitFor(() => {
      expect(countryInput).toHaveValue('Japan')
    })
  },
}
