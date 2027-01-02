'use client'

import type { CSSProperties } from 'react'

import type { TiptapEditorHTMLElement } from '@tiptap/core'

import { EditorContent } from '@tiptap/react'
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'

import type { RichTextTablesMeta } from '#schema'

import preview from '#.storybook/preview'
import {
  clickControl,
  dragControl,
  expectRests,
  findControl,
  holdControl,
  hoverContent,
  hoverControl,
  selectCells,
  tableTexts,
  waitForTable,
} from '#tiptap/__fixtures__/content-controls-play.js'
import { TABLE_A11Y } from '#tiptap/__fixtures__/table-a11y.js'
import { useTestEditor } from '#tiptap/__fixtures__/use-test-editor.js'
import { blockIds } from '#tiptap/blocks'
import { runTableCommand } from '#tiptap/table'
import {
  centerOf,
  createPointerEvent,
} from '#ui/__fixtures__/pointer-events.js'

import { ContentControls } from './content-controls.js'

const TRIPS = `
  <p>Three days out of the old harbour.</p>
  <table>
    <tr><th>Day</th><th>Route</th><th>Distance</th></tr>
    <tr><td>Monday</td><td>To the lighthouse</td><td>12 km</td></tr>
    <tr><td>Tuesday</td><td>Along the cliffs</td><td>9 km</td></tr>
    <tr><td>Wednesday</td><td>Back by ferry</td><td>4 km</td></tr>
  </table>
  <p>Bring a jacket.</p>`

const HEBREW_TRIPS = `
  <p>שלושה ימים מהנמל הישן.</p>
  <table>
    <tr><th>יום</th><th>מסלול</th><th>מרחק</th></tr>
    <tr><td>שני</td><td>אל המגדלור</td><td>12 ק״מ</td></tr>
    <tr><td>שלישי</td><td>לאורך הצוקים</td><td>9 ק״מ</td></tr>
  </table>`

const MONTHS = ['Route', 'March', 'April', 'May', 'June', 'July', 'August']

const WIDE = `
  <table>
    <tr>${MONTHS.map((month) => `<th colwidth="140">${month}</th>`).join('')}</tr>
    <tr>${MONTHS.map((_, index) => `<td>${index || 'Cliffs'}</td>`).join('')}</tr>
    <tr>${MONTHS.map((_, index) => `<td>${index * 2 || 'Ferry'}</td>`).join('')}</tr>
  </table>`

const MERGED = `
  <table>
    <tr><th>Day</th><th>Morning</th><th>Afternoon</th></tr>
    <tr><td>Monday</td><td colspan="2">To the lighthouse</td></tr>
    <tr><td>Tuesday</td><td rowspan="2">Along the cliffs</td><td>Swim</td></tr>
    <tr><td>Wednesday</td><td>Ferry</td></tr>
  </table>`

const FULL_WIDTH = `
  <table>
    <tr><th colwidth="270">Day</th><th colwidth="280">Distance</th></tr>
    <tr><td>Monday</td><td>12 km</td></tr>
  </table>`

const ALL_TABLES: RichTextTablesMeta = {}

const OWN_COLORS: RichTextTablesMeta = {
  colors: [
    { label: 'Sand', value: 'rgb(214 190 150 / 0.35)', swatch: '#d6be96' },
    { label: 'Sea', value: 'rgb(60 130 170 / 0.25)', swatch: '#3c82aa' },
  ],
}

interface HarnessProps {
  html?: string
  tables?: RichTextTablesMeta
  dir?: 'ltr' | 'rtl'
}

const ROOM_BESIDE: CSSProperties = { paddingLeft: 320 }

const frameStyle: CSSProperties = {
  position: 'relative',
  width: 560,
  margin: 56,
}

function Harness({
  html = TRIPS,
  tables = ALL_TABLES,
  dir = 'ltr',
}: HarnessProps) {
  const editor = useTestEditor({ initialHtml: html, tables })
  return (
    <div style={frameStyle} dir={dir}>
      <EditorContent editor={editor} />
      {editor && <ContentControls editor={editor} tables={tables} />}
    </div>
  )
}

/** The handles, bars and menus on the tables of an editor. */
const meta = preview.meta({
  title: 'TipTap/ContentControls',
  component: Harness,
  parameters: { a11y: TABLE_A11Y },
})

const inMenu = () => within(document.body)

async function hoverCell(canvasElement: HTMLElement, text: string) {
  const cell = await within(canvasElement).findByText(text)
  await hoverContent(cell)
  return cell
}

/** Hover a cell for the handles of its row and column, the last ones for the bars that add lines. */
export const Default = meta.story({
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, 'Along the cliffs')
    await findControl('Options for row 3')
    await findControl('Options for column 2')
    await expect(
      inMenu().queryByRole('button', { name: 'Add row' }),
    ).not.toBeInTheDocument()

    await hoverCell(canvasElement, '4 km')
    await findControl('Add row')
    await findControl('Add column')
    await findControl('Add row and column')
  },
})

/** What a click and a drag do, while the pointer rests on a control. */
export const Tooltip = meta.story({
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, '4 km')
    await hoverControl('Add row')
    await waitFor(() =>
      expect(document.body).toHaveTextContent('Drag to add or remove rows'),
    )
  },
})

/** The tooltip of the bar that adds columns, off the table with its arrow on the edge beside the bar. */
async function expectTooltipBeside(canvasElement: HTMLElement) {
  const bar = (await findControl('Add column')).getBoundingClientRect()
  await hoverControl('Add column')
  const table = canvasElement.querySelector('table')!.getBoundingClientRect()
  const isAfter = bar.left > table.left
  await waitFor(() => {
    const popup = within(document.body)
      .getByText(/to add or remove columns/u)
      .closest('[data-side][data-open]')!
    const box = popup.getBoundingClientRect()
    const arrow = popup.querySelector('svg')!.getBoundingClientRect()
    const edge = isAfter ? box.left : box.right
    expect(isAfter ? edge > bar.right : edge < bar.left).toBe(true)
    expect(Math.abs((arrow.left + arrow.right) / 2 - edge)).toBeLessThan(6)
  })
}

export const ColumnTooltip = meta.story({
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, '4 km')
    await expectTooltipBeside(canvasElement)
  },
})

export const ColumnTooltipRightToLeft = meta.story({
  args: { html: HEBREW_TRIPS, dir: 'rtl' },
  decorators: [
    (Story) => (
      <div style={ROOM_BESIDE}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, '12 ק״מ')
    await expectTooltipBeside(canvasElement)
  },
})

/** A click on a handle selects its line and opens its menu. */
export const RowMenu = meta.story({
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, 'Along the cliffs')
    await clickControl('Options for row 3')
    await userEvent.click(
      await inMenu().findByRole('menuitem', { name: 'Duplicate' }),
    )
    await waitForTable(canvasElement, (texts) => {
      expect(texts.map(([day]) => day)).toEqual([
        'Day',
        'Monday',
        'Tuesday',
        'Tuesday',
        'Wednesday',
      ])
    })
    await waitFor(() =>
      expect(within(canvasElement).getByRole('textbox')).toHaveFocus(),
    )

    await hoverCell(canvasElement, 'Monday')
    await clickControl('Options for row 2')
    await inMenu().findByRole('menuitem', { name: 'Insert above' })
  },
})

/** The first column's menu also makes it the header and lays out the widths. */
export const ColumnMenu = meta.story({
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, 'Monday')
    await clickControl('Options for column 1')
    await userEvent.click(
      await inMenu().findByRole('menuitemcheckbox', { name: 'Header column' }),
    )
    await waitFor(() =>
      expect(
        within(canvasElement).getByRole('columnheader', { name: 'Monday' }),
      ).toBeInTheDocument(),
    )

    await hoverCell(canvasElement, 'Monday')
    await clickControl('Options for column 1')
    await expect(
      await inMenu().findByRole('menuitemcheckbox', { name: 'Header column' }),
    ).toBeChecked()
  },
})

/** While it closes, the menu stays where it opened, though the handle is over another column by then. */
export const MenuRests = meta.story({
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, 'Monday')
    await clickControl('Options for column 1')
    await expectRests(
      await inMenu().findByRole('menu'),
      'Options for column 3',
      await within(canvasElement).findByText('12 km'),
    )
  },
})

const TWO_TABLES = `
  <p>Someone else deletes this line.</p>
  <table><tr><th>Harbour</th></tr><tr><td>Old town</td></tr></table>
  <table><tr><th>Ferry</th></tr><tr><td>Night boat</td></tr></table>`

/** An open menu stays with its table while someone else edits above it. */
export const MenuKeepsItsTable = meta.story({
  args: { html: TWO_TABLES },
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, 'Old town')
    await clickControl('Options for row 2')
    const item = await inMenu().findByRole('menuitem', { name: 'Delete row' })
    const text: TiptapEditorHTMLElement =
      canvasElement.querySelector('.tiptap')!
    text.editor!.commands.deleteRange({ from: 0, to: 33 })
    await waitFor(() => expect(text.firstElementChild?.tagName).toBe('DIV'))
    await userEvent.click(item)
    await waitFor(() => expect(text).not.toHaveTextContent('Old town'))
    expect(text).toHaveTextContent('HarbourFerryNight boat')
  },
})

/** It closes as someone else adds a row, after which its own lines would be others. */
export const MenuClosesWithNewRow = meta.story({
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, 'Tuesday')
    await clickControl('Options for row 3')
    const menu = await inMenu().findByRole('menu')
    const { editor } =
      canvasElement.querySelector<TiptapEditorHTMLElement>('.tiptap')!
    const [, table] = blockIds(editor!)
    runTableCommand(editor!, { type: 'insertLine', axis: 'row', at: 1 }, table!)
    await waitFor(() => expect(menu).not.toBeInTheDocument())
    expect(tableTexts(canvasElement)).toHaveLength(5)
  },
})

/** A field's own colors, each with its swatch. */
export const Colors = meta.story({
  args: { tables: OWN_COLORS },
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, 'Along the cliffs')
    await clickControl('Options for row 3')
    await userEvent.click(
      await inMenu().findByRole('menuitem', { name: 'Color' }),
    )
    await userEvent.click(
      await inMenu().findByRole('menuitem', { name: 'Sea' }),
    )
    const cell = within(canvasElement).getByRole('cell', { name: 'Tuesday' })
    await waitFor(() =>
      expect(getComputedStyle(cell).backgroundColor).toBe(
        'rgba(60, 130, 170, 0.25)',
      ),
    )

    await hoverCell(canvasElement, 'Monday')
    await clickControl('Options for row 2')
    await userEvent.click(
      await inMenu().findByRole('menuitem', { name: 'Color' }),
    )
    await inMenu().findByRole('menuitem', { name: 'Sand' })
  },
})

/** The lifted column follows the pointer and a line shows where it lands. */
export const MovedColumn = meta.story({
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, 'Along the cliffs')
    await dragControl(await findControl('Options for column 2'), { x: 220 })
    await waitForTable(canvasElement, ([header]) =>
      expect(header).toEqual(['Day', 'Distance', 'Route']),
    )

    await hoverCell(canvasElement, 'Monday')
    await holdControl(await findControl('Options for column 1'), { x: 220 })
  },
})

/** The corner adds rows and columns at once; a click adds one of each. */
export const AddedLines = meta.story({
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, '4 km')
    await clickControl('Add row')
    await waitForTable(canvasElement, (texts) => expect(texts).toHaveLength(5))

    const cells = within(canvasElement).getAllByRole('cell')
    await hoverContent(cells.at(-1)!)
    await holdControl(await findControl('Add row and column'), {
      x: 100,
      y: 80,
    })
    await expect(canvasElement).toHaveTextContent('4 × 7')
  },
})

/** A drag back takes empty rows away and leaves those with text. */
export const RemovedLines = meta.story({
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, '4 km')
    await dragControl(await findControl('Add row'), { y: 100 })
    await waitForTable(canvasElement, (texts) =>
      expect(texts.length).toBeGreaterThan(5),
    )

    const cells = within(canvasElement).getAllByRole('cell')
    await hoverContent(cells.at(-1)!)
    await holdControl(await findControl('Add row'), { y: -400 })
    await expect(canvasElement).toHaveTextContent('3 × 4')
  },
})

/** A column's boundary drags it to a width in pixels. */
export const ResizedColumn = meta.story({
  play: async ({ canvasElement }) => {
    const widthOfRoutes = () =>
      within(canvasElement)
        .getByRole('columnheader', { name: 'Route' })
        .getBoundingClientRect().width
    await hoverCell(canvasElement, 'Along the cliffs')
    const width = widthOfRoutes()
    await dragControl(await findControl('Width of column 2'), { x: -60 })
    await waitFor(() => expect(widthOfRoutes()).toBeCloseTo(width - 60, -1))

    await hoverCell(canvasElement, 'Along the cliffs')
    await holdControl(await findControl('Width of column 2'), { x: 90 })
  },
})

/** The last column goes on past the edge of the text, which then scrolls. */
export const WidenedPastEdge = meta.story({
  args: { html: FULL_WIDTH },
  play: async ({ canvasElement }) => {
    const table = canvasElement.querySelector('table')!
    const wrapper = canvasElement.querySelector('.tableWrapper')!
    expect(wrapper.scrollWidth).toBe(wrapper.clientWidth)
    const cell = await hoverCell(canvasElement, '12 km')
    const boundary = await findControl('Width of column 2')
    const release = await holdControl(boundary, { x: 90 })
    expect(boundary).toBeInTheDocument()
    await release()
    await waitFor(() => expect(table.offsetWidth).toBeCloseTo(550 + 90, -1))
    expect(wrapper.scrollWidth).toBeGreaterThan(wrapper.clientWidth)
    await hoverContent(cell)
    await findControl('Options for row 2')
  },
})

/** Escape drops nothing. */
export const CancelledDrag = meta.story({
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const before = tableTexts(canvasElement)
    await hoverCell(canvasElement, 'Along the cliffs')
    const handle = await findControl('Options for row 3')
    const release = await holdControl(handle, { y: -60 })
    fireEvent.keyDown(document.body, { key: 'Escape' })
    await release()
    await expect(tableTexts(canvasElement)).toEqual(before)
  },
})

/** Selected cells have a menu of their own, e.g. to merge them. */
export const CellMenu = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await selectCells(
      await canvas.findByText('To the lighthouse'),
      await canvas.findByText('9 km'),
    )
    await clickControl('Cell options')
    await inMenu().findByRole('menuitem', { name: 'Merge cells' })
  },
})

/** The cell with the caret has the menu as well, and keeps the caret. */
export const CaretCellMenu = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByText('To the lighthouse'))
    await clickControl('Cell options')
    await userEvent.click(
      await inMenu().findByRole('menuitem', { name: 'Header cell' }),
    )
    await waitFor(() =>
      expect(
        canvas.getByRole('columnheader', { name: 'To the lighthouse' }),
      ).toBeInTheDocument(),
    )
    await waitFor(() => expect(canvas.getByRole('textbox')).toHaveFocus())
    await findControl('Cell options')
  },
})

/** Merged cells are never cut: lines land beside them. */
export const MergedCells = meta.story({
  args: { html: MERGED },
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, 'Monday')
    await holdControl(await findControl('Options for row 2'), { y: 70 })
  },
})

/** Every side is mirrored. */
export const RightToLeft = meta.story({
  args: { html: HEBREW_TRIPS, dir: 'rtl' },
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, '12 ק״מ')
    const column = await findControl('Add column')
    const table = canvasElement.querySelector('table')!
    await expect(column.getBoundingClientRect().right).toBeLessThan(
      table.getBoundingClientRect().left,
    )

    await hoverCell(canvasElement, 'שני')
    await dragControl(await findControl('Options for column 1'), { x: -220 })
    await waitForTable(canvasElement, ([header]) =>
      expect(header).toEqual(['מסלול', 'יום', 'מרחק']),
    )

    await hoverCell(canvasElement, '9 ק״מ')
    await clickControl('Options for column 3')
    await inMenu().findByRole('menuitem', { name: 'Insert right' })
  },
})

/** Controls keep to the part of a wide table that shows. */
export const WideTable = meta.story({
  args: { html: WIDE },
  play: async ({ canvasElement }) => {
    await hoverCell(canvasElement, 'Cliffs')
    await expect(
      inMenu().queryByRole('button', { name: 'Add column' }),
    ).not.toBeInTheDocument()

    const wrapper = canvasElement.querySelector('.tableWrapper')!
    wrapper.scrollLeft = wrapper.scrollWidth
    await hoverCell(canvasElement, 'August')
    await findControl('Add column')
  },
})

/** A finger works on the cell with the caret, whose controls are larger. */
export const Touch = meta.story({
  play: async ({ canvasElement }) => {
    const cell = await within(canvasElement).findByText('Along the cliffs')
    const { x, y } = centerOf(cell)
    cell.dispatchEvent(createPointerEvent('pointerdown', x, y, 'touch'))
    await userEvent.click(cell)
    cell.dispatchEvent(createPointerEvent('pointerdown', x, y, 'touch'))
    const knob = await findControl('Move the end of the selection')
    await dragControl(knob, { x: 120 }, 'touch')
    await findControl('Cell options')
  },
})
