import { useState } from 'react'

import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'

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

const manyAliases = Array.from(
  { length: 30 },
  (_, index) => `Alias ${index + 1}`,
)

const lowInViewport = { paddingTop: '40vh' }

function scrollContainerOf(element: HTMLElement) {
  let current = element.parentElement!
  while (getComputedStyle(current).overflowY !== 'auto') {
    current = current.parentElement!
  }
  return current
}

/** A long list in a popover scrolls inside it once the popover reaches the available height, and the popover stays in view when reopened low in the viewport. */
export const LongListInPopover = meta.story({
  render: () => (
    <div style={lowInViewport}>
      <JsonForm
        schema={listValuesForm.jsonSchema}
        uiSchema={listValuesForm.uiSchema}
        validator={listValuesForm.validator}
        formData={{ contacts: {}, aliases: { ada: manyAliases } }}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const expectInView = (dialog: HTMLElement) => {
      const box = dialog.getBoundingClientRect()
      expect(box.left).toBeGreaterThanOrEqual(0)
      expect(box.bottom).toBeLessThanOrEqual(window.innerHeight)
    }
    await userEvent.click(await canvas.findByText('30 items'))
    const dialog = await body.findByRole('dialog')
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
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
    await userEvent.click(canvas.getByText('30 items'))
    expectInView(await body.findByRole('dialog'))
  },
})

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/** Dragging a row past the end of its list keeps it inside, so the popover cannot scroll on endlessly. */
export const DragInPopover = meta.story({
  render: () => (
    <JsonForm
      schema={listValuesForm.jsonSchema}
      uiSchema={listValuesForm.uiSchema}
      validator={listValuesForm.validator}
      formData={{ contacts: {}, aliases: { ada: ['Countess'] } }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByText('1 item'))
    const dialog = await within(canvasElement.ownerDocument.body).findByRole(
      'dialog',
    )
    const handle = within(dialog).getByRole('button', {
      name: 'Drag to reorder',
    })
    const content = scrollContainerOf(handle)
    const height = content.scrollHeight
    const { left, top } = handle.getBoundingClientRect()
    const at = (offset: number) => ({
      isPrimary: true,
      button: 0,
      clientX: left,
      clientY: top + offset,
    })
    fireEvent.pointerDown(handle, at(0))
    for (const offset of [20, 200, 400, 800]) {
      fireEvent.pointerMove(canvasElement.ownerDocument, at(offset))
      // oxlint-disable-next-line no-await-in-loop -- each move lands a frame apart, in order
      await nextFrame()
    }
    expect(content.scrollHeight).toBe(height)
    fireEvent.pointerUp(canvasElement.ownerDocument, at(800))
  },
})
