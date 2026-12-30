'use client'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { mountedEditor } from '#cms/__tests__/rich-block-document.js'
import {
  clickControl,
  findControl,
  hoverContent,
  waitForTable,
} from '#tiptap/__fixtures__/content-controls-play.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import { TABLE_A11Y } from '#tiptap/__fixtures__/table-a11y.js'

import { RichTextForm } from './__fixtures__/richtext-form.js'
import { WIDE_TABLE } from './__fixtures__/wide-table.js'

const TRIPS = pm.doc(
  pm.p('Three days out of the old harbour.'),
  pm.table(['Day', 'Distance'], ['Monday', '12 km'], ['Tuesday', '9 km']),
)

/** Tables in a rich text field as narrow as the inspector's. */
const meta = preview.meta({
  title: 'UI/Form/JSONForm/RichTextField Tables',
  component: RichTextForm,
  args: { content: TRIPS, options: { tables: {} } },
  parameters: { layout: 'centered', a11y: TABLE_A11Y },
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

const findBar = () => within(document.body).findByRole('toolbar')

const waitForNoBar = () =>
  waitFor(() =>
    expect(
      within(document.body).queryByRole('toolbar'),
    ).not.toBeInTheDocument(),
  )

async function openEditor(canvasElement: HTMLElement) {
  const text = await within(canvasElement).findByRole('textbox', {
    name: 'Content',
  })
  return { text, editor: mountedEditor(text.parentElement!) }
}

const centerX = (element: Element) => {
  const { left, width } = element.getBoundingClientRect()
  return left + width / 2
}

/** The bar stays at what shows of the text as a wide table scrolls. */
export const BarInAWideTable = meta.story({
  args: { content: WIDE_TABLE, options: { tables: {}, features: ['bold'] } },
  play: async ({ canvasElement }) => {
    const { text, editor } = await openEditor(canvasElement)
    const last = editor.view.posAtDOM(within(text).getByText('Week 20'), 0)
    const table = text.querySelector('.tableWrapper')!
    const rightEdge = () => table.getBoundingClientRect().right
    const select = (from: number) =>
      editor
        .chain()
        .setTextSelection({ from, to: last + 4 })
        .focus()
        .run()

    select(last)
    await waitFor(() => expect(table.scrollLeft).toBeGreaterThan(0))
    table.scrollLeft = 0
    const bar = await findBar()
    await waitFor(() =>
      expect(Math.abs(centerX(bar) - rightEdge())).toBeLessThan(2),
    )

    select(1)
    await waitFor(() => expect(centerX(bar)).toBeLessThan(rightEdge() - 50))
  },
})

/** A submenu holds the bar while someone else edits the text. */
export const SubmenuHoldsTheBar = meta.story({
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    await selectMonday(canvasElement)
    await clickControl('Table options')
    const inPage = within(document.body)
    await userEvent.click(await inPage.findByRole('menuitem', { name: 'Row' }))
    const item = await inPage.findByRole('menuitem', { name: 'Delete row' })
    item.focus()
    expect(await findBar()).toBeVisible()
    expect((await findBar()).parentElement).toContainElement(item)
  },
})

/** Without other tools the bar has the table's menu alone, and none shows outside of tables. */
export const WithoutTextTools = meta.story({
  args: { options: { tables: {}, features: [] } },
  play: async ({ canvasElement }) => {
    const { editor } = await openEditor(canvasElement)
    await selectMonday(canvasElement)
    const bar = within(await findBar())
    expect(bar.getAllByRole('button')).toEqual([
      bar.getByRole('button', { name: 'Table options' }),
    ])

    editor.chain().focus().setTextSelection({ from: 1, to: 6 }).run()
    await waitForNoBar()
  },
})
