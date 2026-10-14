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

const listValuesForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'recordListValues',
    props: field.object({
      contacts: field.record(
        field.object({
          name: field.string({ label: 'Name' }),
          email: field.string({ label: 'Email' }),
        }),
        { label: 'Contacts' },
      ),
      aliases: field.record(field.array(field.string({ label: 'Alias' })), {
        label: 'Aliases',
      }),
    }),
  }),
)

/** Object and array values open in a popover; their key input names them, so the row shows the preview without a label. A narrow popover stacks its field labels and keeps the item actions beside the control. */
export const ObjectAndArrayValues = meta.story({
  render: () => (
    <JsonForm
      schema={listValuesForm.jsonSchema}
      uiSchema={listValuesForm.uiSchema}
      validator={listValuesForm.validator}
      formData={{
        contacts: { support: { name: 'Ada', email: 'ada@example.com' } },
        aliases: { ada: ['Countess'] },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const labels = await Promise.all(
      ['support', 'ada'].map((key) => canvas.findByText(key)),
    )
    for (const label of labels) {
      expect(
        label.closest('label')!.getBoundingClientRect().width,
      ).toBeLessThanOrEqual(1)
    }
    await userEvent.click(canvas.getByText('1 item'))
    const popup = within(
      await within(canvasElement.ownerDocument.body).findByRole('dialog'),
    )
    const input = await popup.findByRole('textbox', { name: 'Alias' })
    const inputBox = input.getBoundingClientRect()
    expect(
      popup.getByText('Alias').getBoundingClientRect().bottom,
    ).toBeLessThanOrEqual(inputBox.top)
    const removeBox = popup
      .getByRole('button', { name: 'Remove' })
      .getBoundingClientRect()
    expect(removeBox.top + removeBox.height / 2).toBeCloseTo(
      inputBox.top + inputBox.height / 2,
      0,
    )
  },
})
