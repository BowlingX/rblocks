import { useState } from 'react'

import { expect, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { JsonForm } from '../json-form.js'

const meta = preview.meta({
  title: 'UI/Form/JSONForm/Records',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
})

const recordForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'records',
    props: field.object({
      utm: field.record(field.string(), { label: 'UTM parameters' }),
    }),
  }),
)

function RecordForm({ initial }: { initial: Record<string, string> }) {
  const [formData, setFormData] = useState({ utm: initial })
  return (
    <JsonForm
      schema={recordForm.jsonSchema}
      uiSchema={recordForm.uiSchema}
      validator={recordForm.validator}
      formData={formData}
      onChange={(data) => setFormData(data.formData as typeof formData)}
    />
  )
}

/** Each entry edits its key and value in one row; a new entry starts without a value. */
export const Entries = meta.story({
  render: () => <RecordForm initial={{ utm_source: 'newsletter' }} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByRole('textbox', { name: 'Key' })).toHaveValue(
      'utm_source',
    )
    await userEvent.click(canvas.getByRole('button', { name: 'Add Item' }))
    const keys = await canvas.findAllByRole('textbox', { name: 'Key' })
    expect(keys.at(-1)).toHaveValue('newKey')
    expect(canvas.getByRole('textbox', { name: 'newKey' })).toHaveValue('')
  },
})

/** A record without entries says so. */
export const Empty = meta.story({
  render: () => <RecordForm initial={{}} />,
  play: async ({ canvasElement }) => {
    expect(
      await within(canvasElement).findByText('No items'),
    ).toBeInTheDocument()
  },
})
