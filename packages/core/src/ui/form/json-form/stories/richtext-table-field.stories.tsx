'use client'

import { type CSSProperties, useState } from 'react'

import type { RJSFSchema, UiSchema } from '@rjsf/utils'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import '#ui/form/json-form/theme/fields/richtext-field/richtext-field.jsx'
import {
  clickControl,
  findControl,
  hoverContent,
  waitForTable,
} from '#tiptap/__fixtures__/content-controls-play.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'

import { JsonForm } from '../json-form.js'

const schema: RJSFSchema = {
  type: 'object',
  properties: {
    content: { type: 'object', additionalProperties: true, title: 'Content' },
    note: { type: 'string', title: 'Note' },
  },
}

const uiSchema: UiSchema = {
  content: { 'ui:field': 'RichTextField', 'ui:options': { tables: {} } },
}

const TRIPS = pm.doc(
  pm.p('Three days out of the old harbour.'),
  pm.table(['Day', 'Distance'], ['Monday', '12 km'], ['Tuesday', '9 km']),
)

const columnStyle: CSSProperties = { width: 320 }

function TableForm({ content = TRIPS }: { content?: typeof TRIPS }) {
  const [formData] = useState(() => ({ content }))
  return (
    <div style={columnStyle}>
      <JsonForm schema={schema} uiSchema={uiSchema} formData={formData} />
    </div>
  )
}

/** Tables in a rich text field as narrow as the inspector's. */
const meta = preview.meta({
  title: 'UI/Form/JSONForm/RichTextField Tables',
  component: TableForm,
  parameters: { layout: 'centered' },
})

/** The controls stay inside the field, over the table's edges where it has no room beside them. */
export const Narrow = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await hoverContent(await canvas.findByText('9 km'))
    const field = canvasElement.querySelector('[data-mode]')!
    const { left, right } = field.getBoundingClientRect()
    const controls = await Promise.all(
      ['Options for row 3', 'Add column'].map(findControl),
    )
    for (const control of controls) {
      const rect = control.getBoundingClientRect()
      expect(rect.left).toBeGreaterThanOrEqual(left)
      expect(rect.right).toBeLessThanOrEqual(right)
    }

    await clickControl('Add row')
    await waitForTable(canvasElement, (texts) => expect(texts).toHaveLength(4))
  },
})

/** The outline and handles of selected lines go with the focus. */
export const HidesOnBlur = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await hoverContent(await canvas.findByText('Monday'))
    await clickControl('Options for row 2')
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(canvas.getByRole('textbox', { name: 'Content' })).toHaveFocus(),
    )
    await findControl('Options for row 2')

    await userEvent.click(canvas.getByRole('textbox', { name: 'Note' }))
    await waitFor(() =>
      expect(
        canvas.queryByRole('button', { name: 'Options for row 2' }),
      ).not.toBeInTheDocument(),
    )
  },
})
