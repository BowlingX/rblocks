'use client'

import { type CSSProperties, useState } from 'react'

import type { RJSFSchema, UiSchema } from '@rjsf/utils'

import { isMacOS } from '@tiptap/core'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import '#ui/form/json-form/theme/fields/richtext-field/richtext-field.jsx'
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

import { JsonForm } from '../json-form.js'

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

const columnStyle: CSSProperties = { width: 320 }

interface DialogFormProps {
  content?: typeof TRIPS
  options?: Record<string, unknown>
  readonly?: boolean
}

const ALL_BLOCKS = { tables: {}, assets: { accept: ['image', 'video'] } }

function DialogForm({
  content = TRIPS,
  options = ALL_BLOCKS,
  readonly = false,
}: DialogFormProps) {
  const [formData] = useState(() => ({ content }))
  const [schema] = useState<RJSFSchema>({
    type: 'object',
    properties: {
      content: { type: 'object', additionalProperties: true, title: 'Content' },
      note: { type: 'string', title: 'Note' },
    },
  })
  const [uiSchema] = useState<UiSchema>({
    content: {
      'ui:field': 'RichTextField',
      'ui:options': options,
      'ui:readonly': readonly,
    },
  })
  return (
    <div style={columnStyle}>
      <JsonForm schema={schema} uiSchema={uiSchema} formData={formData} />
    </div>
  )
}

/** A rich text field opens in a large window with its tools always in view. */
const meta = preview.meta({
  title: 'UI/Form/JSONForm/RichTextField Dialog',
  component: DialogForm,
  decorators: [withGalleryProviders],
  parameters: {
    layout: 'centered',
    a11y: TABLE_A11Y,
    msw: { handlers: galleryStoryHandlers },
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
    const { dialog } = await openDialog(canvasElement)
    await userEvent.keyboard('/')
    await dialog.findByRole('listbox')
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(dialog.queryByRole('listbox')).not.toBeInTheDocument(),
    )
    await onPage().findByRole('dialog')
    await userEvent.keyboard('{Escape}')
    await waitForClosed()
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
