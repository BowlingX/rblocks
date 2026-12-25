import { useState } from 'react'

import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { defineComponent, field } from '#schema'
import {
  centerOf,
  createPointerEvent,
  nextFrame,
} from '#ui/__fixtures__/pointer-events.js'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'
import { findScrollParent } from '#ui/form/json-form/theme/templates/array-field/scroll-target.js'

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

/** Tabbing from a renamed key keeps focus in its row; the rename lands once focus leaves the row. */
export const RenameKey = meta.story({
  render: () => <RecordForm initial={{ utm_source: 'newsletter' }} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const key = canvas.getByRole('textbox', { name: 'Key' })
    await userEvent.clear(key)
    await userEvent.type(key, 'utm_medium')
    await userEvent.tab()
    expect(canvas.getByRole('textbox', { name: 'utm_source' })).toHaveFocus()

    await userEvent.click(canvasElement)
    expect(
      await canvas.findByRole('textbox', { name: 'utm_medium' }),
    ).toHaveValue('newsletter')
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

const listValuesArgs = {
  schema: listValuesForm.jsonSchema,
  uiSchema: listValuesForm.uiSchema,
  validator: listValuesForm.validator,
}

async function openPopover(canvasElement: HTMLElement, preview: string) {
  await userEvent.click(await within(canvasElement).findByText(preview))
  return within(canvasElement.ownerDocument.body).findByRole('dialog')
}

const scrollContainerOf = (element: HTMLElement) =>
  findScrollParent(element) as HTMLElement

/** Object and array values show a preview beside their key and open in a popover, whose rows keep their label beside the control. */
export const ObjectAndArrayValues = meta.story({
  args: {
    ...listValuesArgs,
    formData: {
      contacts: { support: { name: 'Ada', email: 'ada@example.com' } },
      aliases: { ada: ['Countess'] },
    },
  },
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
    const popup = within(await openPopover(canvasElement, '1 item'))
    const input = await popup.findByRole('textbox', { name: 'Alias' })
    const inputBox = input.getBoundingClientRect()
    const labelBox = popup.getByText('Alias').getBoundingClientRect()
    expect(labelBox.right).toBeLessThanOrEqual(inputBox.left)
    expect(labelBox.top + labelBox.height / 2).toBeCloseTo(
      inputBox.top + inputBox.height / 2,
      0,
    )
    const removeBox = popup
      .getByRole('button', { name: 'Remove' })
      .getBoundingClientRect()
    expect(removeBox.top + removeBox.height / 2).toBeCloseTo(
      inputBox.top + inputBox.height / 2,
      0,
    )
  },
})

const manyAliases = Array.from(
  { length: 30 },
  (_, index) => `Alias ${index + 1}`,
)

/** A long list scrolls inside its popover, which stays in view when reopened low in the viewport. */
export const LongListInPopover = meta.story({
  args: { ...listValuesArgs, formData: { aliases: { ada: manyAliases } } },
  decorators: [
    (Story) => (
      <div style={{ paddingTop: '40vh' }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const expectInView = (dialog: HTMLElement) => {
      const box = dialog.getBoundingClientRect()
      expect(box.left).toBeGreaterThanOrEqual(0)
      expect(box.bottom).toBeLessThanOrEqual(window.innerHeight)
    }
    const dialog = await openPopover(canvasElement, '30 items')
    expectInView(dialog)
    const content = scrollContainerOf(
      within(dialog).getByDisplayValue('Alias 1'),
    )
    expect(content.scrollHeight).toBeGreaterThan(content.clientHeight)
    content.scrollTop = content.scrollHeight
    expect(
      await within(dialog).findByDisplayValue('Alias 30'),
    ).toBeInTheDocument()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
    expectInView(await openPopover(canvasElement, '30 items'))
  },
})

/** Dragging a row past the end of its list keeps it inside, so the popover cannot grow. */
export const DragInPopover = meta.story({
  args: { ...listValuesArgs, formData: { aliases: { ada: ['Countess'] } } },
  play: async ({ canvasElement }) => {
    const dialog = await openPopover(canvasElement, '1 item')
    const handle = within(dialog).getByRole('button', {
      name: 'Drag to reorder',
    })
    const content = scrollContainerOf(handle)
    const height = content.scrollHeight
    const { x, y } = centerOf(handle)
    const document = canvasElement.ownerDocument
    fireEvent(handle, createPointerEvent('pointerdown', x, y))
    for (const offset of [20, 200, 400, 800]) {
      fireEvent(document, createPointerEvent('pointermove', x, y + offset))
      // oxlint-disable-next-line no-await-in-loop -- each move lands a frame apart, in order
      await nextFrame()
    }
    expect(content.scrollHeight).toBe(height)
    fireEvent(document, createPointerEvent('pointerup', x, y + 800))
  },
})
