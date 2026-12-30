'use client'

import { type ReactNode, useState } from 'react'

import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  type ComponentRegistry,
  type SchemaRegistry,
  createPageDocument,
} from '#cms'
import { mountedEditor } from '#cms/__tests__/rich-block-document.js'
import { onRightToLeftSite } from '#frame/__fixtures__/right-to-left-site.js'
import { defineComponent, field, type PropsOf } from '#schema'
import {
  clickControl,
  dragControl,
  findControl,
  holdControl,
  hoverContent,
  waitForTable,
} from '#tiptap/__fixtures__/content-controls-play.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import { centerOf } from '#ui/__fixtures__/pointer-events.js'
import { waitForFocusWithin } from '#ui/__fixtures__/wait-for-focus.js'
import { getRenderedScale } from '#ui/canvas'

import {
  pinchInIframe,
  startInlineEditing,
  waitForCanvasIframe,
} from './__fixtures__/canvas-play.js'
import { CanvasRichtextStoryShell } from './__fixtures__/canvas-story-shell.js'

const proseSchema = defineComponent({
  type: 'tableProse',
  props: field.object({
    content: field.richtext({ label: 'Content', tables: {} }),
  }),
})

const pageCss = `
  .table-prose { font: 16px/1.5 system-ui; }
  .table-prose :is(td, th) { border: 1px solid #ccc; padding: 0.5em; text-align: start; }
  .table-prose :is(td, th) > p { margin: 0; }
  .table-prose th { background: #f4f4f4; }`

function TableProse({ content }: PropsOf<typeof proseSchema>) {
  return (
    <div className="table-prose">
      <style>{pageCss}</style>
      {content as ReactNode}
    </div>
  )
}

const schemaRegistry = { tableProse: proseSchema } satisfies SchemaRegistry
const componentRegistry: ComponentRegistry<typeof schemaRegistry> = {
  tableProse: { schema: proseSchema, component: TableProse },
}

const TRIPS = pm.doc(
  pm.p('Three days out of the old harbour.'),
  pm.table(
    ['Day', 'Route', 'Distance'],
    ['Monday', 'To the lighthouse', '12 km'],
    ['Tuesday', 'Along the cliffs', '9 km'],
    ['Wednesday', 'Back by ferry', '4 km'],
  ),
  pm.p('Bring a jacket.'),
)

const MONTHS =
  'January February March April May June July August September October November December'.split(
    ' ',
  )

const YEAR = pm.doc(
  pm.p('Nights booked in each house.'),
  pm.table(
    ['House', ...MONTHS],
    ['Villa Pool', ...MONTHS.map((_, month) => `${month * 2}`)],
    ['Harbour Loft', ...MONTHS.map((_, month) => `${30 - month}`)],
  ),
)

const HEBREW_TRIPS = pm.doc(
  pm.p('שלושה ימים מהנמל הישן.'),
  pm.table(
    ['יום', 'מסלול', 'מרחק'],
    ['שני', 'אל המגדלור', '12 ק״מ'],
    ['שלישי', 'לאורך הצוקים', '9 ק״מ'],
  ),
)

function CanvasTableStory({
  content,
  iframeId,
}: {
  content: typeof TRIPS
  iframeId: string
}) {
  const [doc] = useState(() => {
    const created = createPageDocument({
      ydoc: new Y.Doc(),
      registry: schemaRegistry,
    })
    created.addNode('root', 'tableProse', { content })
    return created
  })
  const [undoManager] = useState(
    () => new Y.UndoManager(new Y.Doc().getMap('undo')),
  )
  return (
    <CanvasRichtextStoryShell
      doc={doc}
      registry={componentRegistry}
      undoManager={undoManager}
      iframeId={iframeId}
    />
  )
}

/** Tables edited in place on the canvas. Double-click the text, then hover the table. */
const meta = preview.meta({
  title: 'Editor/RichText Tables',
  component: CanvasTableStory,
  parameters: { layout: 'fullscreen' },
})

const inParent = () => within(document.body)

async function startEditing(canvasElement: HTMLElement) {
  const iframe = await waitForCanvasIframe(canvasElement)
  const editable = await startInlineEditing(canvasElement, iframe, 'content')
  return { iframe, editable }
}

/** A row's menu and a dragged column change the text, which stays in editing. */
export const EditedInPlace = meta.story({
  args: { content: TRIPS, iframeId: 'tables-edited' },
  play: async ({ canvasElement }) => {
    const { editable } = await startEditing(canvasElement)
    await hoverContent(within(editable).getByText('Along the cliffs'))
    await dragControl(await findControl('Options for column 2'), { x: 220 })
    await waitForTable(editable, ([header]) =>
      expect(header).toEqual(['Day', 'Distance', 'Route']),
    )

    await hoverContent(within(editable).getByText('Tuesday'))
    await clickControl('Options for row 3')
    await userEvent.click(
      await inParent().findByRole('menuitem', { name: 'Delete row' }),
    )
    await waitForTable(editable, (texts) => expect(texts).toHaveLength(3))
    await waitFor(() =>
      expect(editable.ownerDocument.activeElement).toBe(editable),
    )

    await hoverContent(within(editable).getByText('4 km'))
    await findControl('Add row')
    expect(editable.isContentEditable).toBe(true)
  },
})

/** Escape closes a menu and keeps the text in editing. */
export const EscapeClosesMenu = meta.story({
  args: { content: TRIPS, iframeId: 'tables-escape' },
  play: async ({ canvasElement }) => {
    const { editable } = await startEditing(canvasElement)
    await hoverContent(within(editable).getByText('Monday'))
    await clickControl('Options for row 2')
    await waitForFocusWithin(await inParent().findByRole('menu'))
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(inParent().queryByRole('menu')).not.toBeInTheDocument(),
    )
    expect(editable.isContentEditable).toBe(true)
  },
})

/** Escape ends a drag and keeps the text in editing. */
export const EscapeEndsDrag = meta.story({
  args: { content: TRIPS, iframeId: 'tables-escape-drag' },
  play: async ({ canvasElement }) => {
    const { editable } = await startEditing(canvasElement)
    const column = within(editable).getByRole('columnheader', { name: 'Route' })
    const width = column.offsetWidth
    await hoverContent(within(editable).getByText('Along the cliffs'))
    const boundary = await findControl('Width of column 2')
    const release = await holdControl(boundary, { x: 60 })
    await waitFor(() => expect(column.offsetWidth).toBeGreaterThan(width))
    fireEvent.keyDown(editable, { key: 'Escape' })
    await waitFor(() => expect(column.offsetWidth).toBe(width))
    await release()
    expect(column.offsetWidth).toBe(width)
    expect(editable.isContentEditable).toBe(true)
  },
})

/** Leaving the text with cells selected puts the caret back into text. */
export const LeavesSelectedCells = meta.story({
  args: { content: TRIPS, iframeId: 'tables-leaves' },
  play: async ({ canvasElement }) => {
    const { editable } = await startEditing(canvasElement)
    const editor = mountedEditor(editable.parentElement!)
    await hoverContent(within(editable).getByText('Monday'))
    await clickControl('Options for row 2')
    await waitForFocusWithin(await inParent().findByRole('menu'))
    expect(editor.state.selection.$from.parent.inlineContent).toBe(false)
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(editable.ownerDocument.activeElement).toBe(editable),
    )
    fireEvent.keyDown(editable, { key: 'Escape' })
    await waitFor(() => expect(editable.isContentEditable).toBe(false))
    const { $from, empty } = editor.state.selection
    expect(empty).toBe(true)
    expect($from.parent.inlineContent).toBe(true)
  },
})

/** Controls keep their size while the page is drawn smaller. */
export const ZoomedOut = meta.story({
  args: { content: TRIPS, iframeId: 'tables-zoomed' },
  play: async ({ canvasElement }) => {
    const { iframe, editable } = await startEditing(canvasElement)
    await hoverContent(within(editable).getByText('Along the cliffs'))
    const { height } = (
      await findControl('Options for column 2')
    ).getBoundingClientRect()
    await waitFor(() => {
      pinchInIframe(iframe, 50)
      expect(getRenderedScale(iframe)).toBeLessThan(0.7)
    })
    await hoverContent(within(editable).getByText('Along the cliffs'))
    await waitFor(async () => {
      const handle = await findControl('Options for column 2')
      expect(handle.getBoundingClientRect().height).toBeCloseTo(height, 0)
    })
    await dragControl(await findControl('Options for row 3'), { y: -60 })
    await waitForTable(editable, (texts) =>
      expect(texts.map(([day]) => day)).toEqual([
        'Tuesday',
        'Day',
        'Monday',
        'Wednesday',
      ]),
    )
  },
})

const leftOf = (element: Element) => element.getBoundingClientRect().left

/** The caret starts in the last cell, which the table scrolls to. */
async function scrollToStart(editable: HTMLElement) {
  const table = editable.querySelector('.tableWrapper')!
  await waitFor(() => expect(table.scrollLeft).toBeGreaterThan(0))
  table.scrollLeft = 0
  return table
}

/** The bar over a selection in a table ends with everything the table offers. */
export const DeletedFromTheBar = meta.story({
  args: { content: TRIPS, iframeId: 'tables-bar' },
  play: async ({ canvasElement }) => {
    const { editable } = await startEditing(canvasElement)
    const editor = mountedEditor(editable.parentElement!)
    const isInBar = () =>
      inParent().queryByRole('button', { name: 'Table options' }) !== null
    editor.chain().focus().setTextSelection({ from: 1, to: 6 }).run()
    const bar = await inParent().findByRole('toolbar')
    expect(isInBar()).toBe(false)

    const cell = editor.view.posAtDOM(within(editable).getByText('Monday'), 0)
    editor.commands.setTextSelection({ from: cell, to: cell + 6 })
    await waitFor(() => expect(isInBar()).toBe(true))
    const takesNoFocus = !fireEvent.mouseDown(bar)
    expect(takesNoFocus).toBe(true)
    await userEvent.click(
      within(bar).getByRole('button', { name: 'Table options' }),
    )
    await userEvent.click(
      await inParent().findByRole('menuitem', { name: 'Delete table' }),
    )
    await waitFor(() => expect(editable.querySelector('table')).toBeNull())
    await waitFor(() =>
      expect(editable.ownerDocument.activeElement).toBe(editable),
    )
  },
})

/** A sideways gesture over the edited table scrolls it, every other one moves the canvas. */
export const WideTable = meta.story({
  args: { content: YEAR, iframeId: 'tables-wide' },
  play: async ({ canvasElement }) => {
    const { editable } = await startEditing(canvasElement)
    const table = await scrollToStart(editable)
    const isLeftToTable = fireEvent.wheel(
      within(editable).getByText('Villa Pool'),
      { deltaX: 40, deltaY: 0 },
    )
    expect(isLeftToTable).toBe(true)

    await hoverContent(within(editable).getByText('Villa Pool'))
    const border = await findControl('Width of column 1')
    fireEvent.wheel(border, { deltaX: 40, deltaY: 0 })
    await waitFor(() => expect(table.scrollLeft).toBe(40))
  },
})

/** The menu of a cell stays at its text as the table scrolls. */
export const MenuInAWideTable = meta.story({
  args: { content: YEAR, iframeId: 'tables-wide-menu' },
  play: async ({ canvasElement }) => {
    const { iframe, editable } = await startEditing(canvasElement)
    const table = await scrollToStart(editable)
    const editor = mountedEditor(editable.parentElement!)
    const text = within(editable).getByText('January')
    editor.chain().focus(editor.view.posAtDOM(text, 0)).insertContent('/').run()
    const menu = await inParent().findByRole('listbox')
    const distance = () =>
      leftOf(menu) - leftOf(iframe) - leftOf(text) * getRenderedScale(iframe)
    await waitFor(() => expect(Math.abs(distance())).toBeLessThan(4))
    table.scrollLeft = 40
    await waitFor(() => expect(Math.abs(distance())).toBeLessThan(4))
  },
})

/** Edits the text and opens the picker beside its last block. */
async function openPicker(canvasElement: HTMLElement) {
  const { editable } = await startEditing(canvasElement)
  await hoverContent(within(editable).getByText('Bring a jacket.'))
  await clickControl('Add a block')
  const picker = await inParent().findByRole('dialog', { name: 'Add a block' })
  const search = within(picker).getByRole('combobox')
  await waitFor(() => expect(search).toHaveFocus())
  return { editable, picker, search }
}

/** The + beside a block on the page adds one after it and keeps the text in editing. */
export const AddsBlock = meta.story({
  args: { content: TRIPS, iframeId: 'tables-add-block' },
  play: async ({ canvasElement }) => {
    const { editable } = await openPicker(canvasElement)
    await userEvent.keyboard('heading 2{Enter}')
    await waitFor(() =>
      expect(editable.lastElementChild).toMatchObject({ tagName: 'H2' }),
    )
    await waitFor(() =>
      expect(editable.ownerDocument.activeElement).toBe(editable),
    )
    expect(editable.isContentEditable).toBe(true)
  },
})

/** A press in the text, which is in a frame of its own, closes the picker. */
export const PressClosesPicker = meta.story({
  args: { content: TRIPS, iframeId: 'tables-picker-closes' },
  play: async ({ canvasElement }) => {
    const { editable, picker } = await openPicker(canvasElement)
    fireEvent.pointerDown(within(editable).getByText('To the lighthouse'))
    await waitFor(() => expect(picker).not.toBeInTheDocument())
    expect(editable.isContentEditable).toBe(true)
  },
})

/** The open picker hides while the canvas moves and stands beside the + again after. */
export const PickerFollowsCanvas = meta.story({
  args: { content: TRIPS, iframeId: 'tables-picker-follows' },
  play: async ({ canvasElement }) => {
    const { picker, search } = await openPicker(canvasElement)
    const { x } = picker.getBoundingClientRect()

    const canvas = within(canvasElement).getByTestId('infinite-canvas-root')
    fireEvent.wheel(canvas, { deltaX: -80, deltaY: 0 })
    await waitFor(() => expect(picker).not.toBeVisible())
    await waitFor(() => expect(picker).toBeVisible())
    await waitFor(() =>
      expect(picker.getBoundingClientRect().x).toBeGreaterThan(x + 60),
    )
    await expect(search).toHaveFocus()
  },
})

/** The picker points where the + was at every zoom. */
export const PickerFollowsZoom = meta.story({
  args: { content: TRIPS, iframeId: 'tables-picker-zooms' },
  play: async ({ canvasElement }) => {
    const { editable, picker } = await openPicker(canvasElement)
    const iframe = await waitForCanvasIframe(canvasElement)
    const scale = () => getRenderedScale(iframe)
    const ahead = () => {
      const { left } = editable.getBoundingClientRect()
      const text = iframe.getBoundingClientRect().left + left * scale()
      return (text - centerOf(picker.firstElementChild!).x) / scale()
    }
    const before = ahead()

    await waitFor(() => {
      pinchInIframe(iframe, 20)
      expect(scale()).toBeLessThan(0.8)
    })
    await waitFor(() => expect(picker).toBeVisible())
    await waitFor(() => expect(Math.abs(ahead() - before)).toBeLessThan(2))
  },
})

export const RightToLeft = meta.story({
  args: { content: HEBREW_TRIPS, iframeId: 'tables-right-to-left' },
  beforeEach: onRightToLeftSite(),
  play: async ({ canvasElement }) => {
    const { editable } = await startEditing(canvasElement)
    await hoverContent(within(editable).getByText('9 ק״מ'))
    await clickControl('Options for column 3')
    await inParent().findByRole('menuitem', { name: 'Insert right' })
  },
})
