'use client'

import { type ComponentProps, useCallback, useState } from 'react'

import { isMacOS } from '@tiptap/core'
import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  galleryStoryHandlers,
  withGalleryProviders,
} from '#tiptap/__fixtures__/asset-gallery-story-fixtures.jsx'
import {
  clickAt,
  clickControl,
  hoverContent,
  tableTexts,
  waitForTable,
} from '#tiptap/__fixtures__/content-controls-play.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import { TABLE_A11Y } from '#tiptap/__fixtures__/table-a11y.js'
import { nextFrame } from '#ui/__fixtures__/pointer-events.js'

import { RichTextForm } from './__fixtures__/richtext-form.js'
import { WIDE_TABLE } from './__fixtures__/wide-table.js'

const TRIPS = pm.doc(
  pm.h(2, 'Along the coast'),
  pm.p('Three days out of the old harbour.'),
  pm.table(
    ['Day', 'Route', 'Distance'],
    ['Monday', 'To the lighthouse', '12 km'],
    ['Tuesday', 'Along the cliffs', '9 km'],
  ),
  pm.p('Bring a jacket.'),
)

const LONG_TEXT = pm.doc(
  ...Array.from({ length: 30 }, (_, index) =>
    pm.p(`Day ${index + 1}. ${'The path follows the shore. '.repeat(8)}`),
  ),
)

const ALL_BLOCKS = { tables: {}, assets: { accept: ['image', 'video'] } }

/** A rich text field opens in a large window with its tools always in view. */
const meta = preview.meta({
  title: 'UI/Form/JSONForm/RichTextField Dialog',
  component: RichTextForm,
  args: { content: TRIPS, options: ALL_BLOCKS },
  decorators: [withGalleryProviders],
  parameters: {
    layout: 'centered',
    a11y: TABLE_A11Y,
  },
  beforeEach: ({ msw }) => {
    msw.use(...galleryStoryHandlers)
  },
})

const onPage = () => within(document.body)

async function openDialog(canvasElement: HTMLElement) {
  await userEvent.click(
    await within(canvasElement).findByRole('button', {
      name: 'Open in large editor',
    }),
  )
  const dialog = within(await onPage().findByRole('dialog'))
  const text = await dialog.findByRole('textbox', { name: 'Content' })
  await waitFor(() => expect(text).toHaveFocus())
  return { dialog, text }
}

const waitForClosed = () =>
  waitFor(() => expect(onPage().queryByRole('dialog')).not.toBeInTheDocument())

async function openSlashMenu(canvasElement: HTMLElement) {
  const { dialog } = await openDialog(canvasElement)
  await userEvent.keyboard('/')
  await dialog.findByRole('listbox')
  return dialog
}

const waitForNoSlashMenu = (dialog: ReturnType<typeof within>) =>
  waitFor(() => expect(dialog.queryByRole('listbox')).not.toBeInTheDocument())

/** The button beside the label opens the window. */
export const Default = meta.story({
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole('button', {
      name: 'Open in large editor',
    })
  },
})

export const Opened = meta.story({
  play: async ({ canvasElement }) => {
    const { dialog } = await openDialog(canvasElement)
    dialog.getByRole('toolbar', { name: 'Text tools' })
  },
})

/** Field and window are one editor: the caret, the text and the history move along. */
export const MovesAlong = meta.story({
  play: async ({ canvasElement }) => {
    const { dialog, text } = await openDialog(canvasElement)
    await clickAt(dialog.getByText('Bring a jacket.'))
    await userEvent.keyboard(' And boots. ')
    await waitFor(() => expect(text).toHaveTextContent('And boots.'))
    await userEvent.click(dialog.getByRole('button', { name: 'Done' }))
    await waitForClosed()

    const field = within(canvasElement).getByRole('textbox', {
      name: 'Content',
    })
    expect(field).toHaveTextContent('And boots.')
    await waitFor(() => expect(field).toHaveFocus())
    const key = isMacOS() ? 'Meta' : 'Control'
    await userEvent.keyboard(`{${key}>}z{/${key}}`)
    await waitFor(() => expect(field).not.toHaveTextContent('And boots.'))
  },
})

/** The + of the toolbar adds after the caret's block. */
export const AddsTable = meta.story({
  args: { content: pm.doc(pm.p('Three days out of the old harbour.')) },
  play: async ({ canvasElement }) => {
    const { dialog, text } = await openDialog(canvasElement)
    await userEvent.click(dialog.getByRole('button', { name: 'Add a block' }))
    const picker = within(
      await onPage().findByRole('dialog', { name: 'Add a block' }),
    )
    await waitFor(() => expect(picker.getByRole('combobox')).toHaveFocus())
    await userEvent.keyboard('table{Enter}')
    await picker.findByRole('button', { name: 'Table size: 3 × 3' })
    await userEvent.keyboard('{Enter}')
    await waitForTable(text, (texts) => expect(texts).toHaveLength(3))
    await waitFor(() => expect(text).toHaveFocus())
  },
})

/** The table's own menu stands at the end of the toolbar while the caret is in one. */
export const TableMenu = meta.story({
  play: async ({ canvasElement }) => {
    const { dialog, text } = await openDialog(canvasElement)
    expect(
      dialog.queryByRole('button', { name: 'Table options' }),
    ).not.toBeInTheDocument()
    await clickAt(dialog.getByText('Along the cliffs'))
    await userEvent.click(
      await dialog.findByRole('button', { name: 'Table options' }),
    )
    await userEvent.click(
      await onPage().findByRole('menuitemcheckbox', { name: 'Header column' }),
    )
    await waitFor(() => expect(text.querySelectorAll('th')).toHaveLength(5))
    await waitFor(() => expect(text).toHaveFocus())
    dialog.getByRole('button', { name: 'Table options' })
  },
})

/** Handles and bars have room beside the table here. */
export const TableControls = meta.story({
  play: async ({ canvasElement }) => {
    const { dialog, text } = await openDialog(canvasElement)
    await hoverContent(dialog.getByText('9 km'))
    await clickControl('Add row')
    await waitFor(() => expect(tableTexts(text)).toHaveLength(4))
  },
})

/** Escape closes the slash menu first, then the window. */
export const SlashMenu = meta.story({
  args: { content: pm.doc(pm.p('')) },
  play: async ({ canvasElement }) => {
    const dialog = await openSlashMenu(canvasElement)
    await userEvent.keyboard('{Escape}')
    await waitForNoSlashMenu(dialog)
    await onPage().findByRole('dialog')
    await userEvent.keyboard('{Escape}')
    await waitForClosed()
  },
})

/** The slash menu goes as the focus moves on. */
export const SlashMenuLosesFocus = meta.story({
  tags: ['!autodocs'],
  args: { content: pm.doc(pm.p('')) },
  play: async ({ canvasElement }) => {
    const dialog = await openSlashMenu(canvasElement)
    dialog.getByRole('button', { name: 'Done' }).focus()
    await waitForNoSlashMenu(dialog)
  },
})

function LockedForm(props: ComponentProps<typeof RichTextForm>) {
  const [isLocked, setIsLocked] = useState(false)
  const toggle = useCallback(() => setIsLocked((locked) => !locked), [])
  return (
    <>
      <button type="button" onClick={toggle}>
        Lock
      </button>
      <RichTextForm {...props} readonly={isLocked} />
    </>
  )
}

/** A field locked meanwhile has its text back, and the window stays closed after. */
export const LockedWhileOpen = meta.story({
  tags: ['!autodocs'],
  render: (args) => <LockedForm {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const lock = canvas.getByRole('button', { name: 'Lock' })
    const { dialog } = await openDialog(canvasElement)
    await clickAt(dialog.getByText('Bring a jacket.'))
    await userEvent.keyboard(' And boots. ')
    fireEvent.click(lock)
    await waitForClosed()
    await waitFor(() =>
      expect(
        canvas.getByRole('textbox', { name: 'Content' }),
      ).toHaveTextContent('And boots.'),
    )

    fireEvent.click(lock)
    await canvas.findByRole('button', { name: 'Open in large editor' })
    expect(onPage().queryByRole('dialog')).not.toBeInTheDocument()
  },
})

/** The text scrolls below the tools. */
export const LongText = meta.story({
  args: { content: LONG_TEXT },
  play: async ({ canvasElement }) => {
    const { dialog } = await openDialog(canvasElement)
    const last = dialog.getByText(/^Day 30/u)
    last.scrollIntoView()
    await waitFor(() =>
      expect(dialog.getByRole('toolbar', { name: 'Text tools' })).toBeVisible(),
    )
  },
})

/** A table wider than the window scrolls by itself. */
export const WideTable = meta.story({
  args: { content: WIDE_TABLE },
  play: async ({ canvasElement }) => {
    const { text } = await openDialog(canvasElement)
    const table = text.querySelector('.tableWrapper')!
    expect(table.scrollWidth).toBeGreaterThan(table.clientWidth)
    const page = text.parentElement!.parentElement!
    expect(page.scrollWidth).toBe(page.clientWidth)
  },
})

/** The slash menu stays at its text as a wide table or the page scrolls. */
export const SlashMenuFollows = meta.story({
  tags: ['!autodocs'],
  args: {
    content: pm.doc(...WIDE_TABLE.content!, ...LONG_TEXT.content!),
  },
  play: async ({ canvasElement }) => {
    const { dialog, text } = await openDialog(canvasElement)
    await clickAt(within(text).getByText('Week 5'))
    await userEvent.keyboard(' /')
    const menu = await dialog.findByRole('listbox')
    const cell = within(text).getByText(/^Week 5/u)
    const place = () => {
      const [from, to] = [cell, menu].map((each) =>
        each.getBoundingClientRect(),
      )
      return { x: to!.left - from!.left, y: to!.top - from!.top }
    }
    await waitFor(() => expect(place().y).toBeGreaterThan(0))
    await nextFrame()
    const before = place()
    const isKept = () => {
      expect(place().x).toBeCloseTo(before.x, 0)
      expect(place().y).toBeCloseTo(before.y, 0)
    }
    text.querySelector('.tableWrapper')!.scrollLeft = 60
    await waitFor(isKept)
    text.parentElement!.parentElement!.scrollTop = 30
    await waitFor(isKept)
  },
})

/** A field of one block, and one that cannot be edited, have no window. */
export const SingleBlock = meta.story({
  args: {
    content: pm.doc(pm.p('One line only')),
    options: { singleBlock: { tag: 'paragraph' } },
  },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('One line only')
    expect(
      within(canvasElement).queryByRole('button', {
        name: 'Open in large editor',
      }),
    ).not.toBeInTheDocument()
  },
})
