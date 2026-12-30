'use client'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  clickControl,
  findControl,
  hoverContent,
  waitForTable,
} from '#tiptap/__fixtures__/content-controls-play.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'

import { RichTextForm } from './__fixtures__/richtext-form.js'

const TRIPS = pm.doc(
  pm.p('Three days out of the old harbour.'),
  pm.table(['Day', 'Distance'], ['Monday', '12 km'], ['Tuesday', '9 km']),
)

/** Tables in a rich text field as narrow as the inspector's. */
const meta = preview.meta({
  title: 'UI/Form/JSONForm/RichTextField Tables',
  component: RichTextForm,
  args: { content: TRIPS, options: { tables: {} } },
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

/** Selects a row by its handle and closes the handle's menu. */
async function selectMonday(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  await hoverContent(await canvas.findByText('Monday'))
  await clickControl('Options for row 2')
  await userEvent.keyboard('{Escape}')
  return canvas
}

/** The outline and handles of selected lines go with the focus. */
export const HidesOnBlur = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = await selectMonday(canvasElement)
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

/** The bar over the selected cells has the menu of the whole table. */
export const DeletedFromTheBar = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = await selectMonday(canvasElement)
    await clickControl('Table options')
    await userEvent.click(
      await within(document.body).findByRole('menuitem', {
        name: 'Delete table',
      }),
    )
    await waitFor(() =>
      expect(canvasElement.querySelector('table')).not.toBeInTheDocument(),
    )
    expect(canvas.getByRole('textbox', { name: 'Content' })).toHaveFocus()
  },
})
