'use client'

import type { CSSProperties } from 'react'

import type { TiptapEditorHTMLElement } from '@tiptap/core'

import { EditorContent } from '@tiptap/react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextTablesMeta,
} from '#schema'

import preview from '#.storybook/preview'
import {
  galleryStoryHandlers,
  withGalleryProviders,
} from '#tiptap/__fixtures__/asset-gallery-story-fixtures.jsx'
import {
  atRest,
  clickAt,
  clickControl,
  findControl,
  hoverContent,
  hoverControl,
  tableTexts,
} from '#tiptap/__fixtures__/content-controls-play.js'
import { useTestEditor } from '#tiptap/__fixtures__/use-test-editor.js'

import { ContentControls } from './content-controls.js'

const NOTES = `
  <h2>Along the coast</h2>
  <p>Three days out of the old harbour.</p>
  <p>Bring a jacket.</p>`

const ALL_ASSETS: RichTextAssetsMeta = { accept: ['image', 'video'] }
const ALL_TABLES: RichTextTablesMeta = {}

const frameStyle: CSSProperties = {
  position: 'relative',
  width: 560,
  margin: 64,
}

interface HarnessProps {
  html?: string
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta | null
  tables?: RichTextTablesMeta | null
  dir?: 'ltr' | 'rtl'
}

function Harness({
  html = NOTES,
  features,
  assets = ALL_ASSETS,
  tables = ALL_TABLES,
  dir = 'ltr',
}: HarnessProps) {
  const editor = useTestEditor({ initialHtml: html, features, assets, tables })
  return (
    <div style={frameStyle} dir={dir}>
      <EditorContent editor={editor} />
      {editor && (
        <ContentControls
          editor={editor}
          showsInsert
          features={features}
          assets={assets}
          tables={tables}
        />
      )}
    </div>
  )
}

/** The + beside a block, which adds one after it. */
const meta = preview.meta({
  title: 'TipTap/AddBlock',
  component: Harness,
  decorators: [withGalleryProviders],
  beforeEach: ({ msw }) => {
    msw.use(...galleryStoryHandlers)
  },
})

const MIDDLE: CSSProperties = { paddingBlock: 'calc(50vh - 8rem) 50vh' }

const onPage = () => within(document.body)

const findPicker = () => onPage().findByRole('dialog', { name: 'Add a block' })

async function openPicker(canvasElement: HTMLElement, beside: string) {
  await hoverContent(await within(canvasElement).findByText(beside))
  await clickControl('Add a block')
  const picker = await findPicker()
  const search = await within(picker).findByRole('combobox')
  await waitFor(() => expect(search).toHaveFocus())
  return within(picker)
}

const blocksOf = (canvasElement: HTMLElement) =>
  [...within(canvasElement).getByRole('textbox').children].map(
    ({ tagName, textContent }) => [tagName, textContent],
  )

const pickQuote = (picker: ReturnType<typeof within>) =>
  userEvent.click(picker.getByRole('option', { name: /Quote/u }))

const waitForTags = (canvasElement: HTMLElement, tags: string[]) =>
  waitFor(() =>
    expect(blocksOf(canvasElement).map(([tag]) => tag)).toEqual(tags),
  )

/** Hover a block for the + beside it. */
export const Default = meta.story({
  play: async ({ canvasElement }) => {
    await hoverContent(
      await within(canvasElement).findByText('Bring a jacket.'),
    )
    await findControl('Add a block')
  },
})

export const Tooltip = meta.story({
  play: async ({ canvasElement }) => {
    await hoverContent(
      await within(canvasElement).findByText('Bring a jacket.'),
    )
    await hoverControl('Add a block')
    await waitFor(() =>
      expect(document.body).toHaveTextContent('Click to add a block'),
    )
  },
})

/** The new block stands after the hovered one and takes the caret. */
export const AddsAfterBlock = meta.story({
  play: async ({ canvasElement }) => {
    const picker = await openPicker(canvasElement, 'Along the coast')
    await pickQuote(picker)
    await waitForTags(canvasElement, ['H2', 'BLOCKQUOTE', 'P', 'P'])
    await waitFor(() =>
      expect(within(canvasElement).getByRole('textbox')).toHaveFocus(),
    )
    await userEvent.keyboard('Wear boots')
    await waitFor(() =>
      expect(blocksOf(canvasElement)[1]).toEqual(['BLOCKQUOTE', 'Wear boots']),
    )
  },
})

/** The text selected before does not matter. */
export const AddsAfterClickedBlock = meta.story({
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const text =
      canvasElement.querySelector<TiptapEditorHTMLElement>('.tiptap')!
    const to = text.editor!.state.doc.content.size - 1
    text.editor!.chain().focus().setTextSelection({ from: 1, to }).run()
    const picker = await openPicker(canvasElement, 'Bring a jacket.')
    await pickQuote(picker)
    await waitForTags(canvasElement, ['H2', 'P', 'P', 'BLOCKQUOTE'])
  },
})

/** The search field keeps the focus while the arrow keys move through the list. */
export const Picker = meta.story({
  play: async ({ canvasElement }) => {
    const picker = await openPicker(canvasElement, 'Bring a jacket.')
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    await waitFor(() =>
      expect(picker.getByRole('option', { selected: true })).toHaveTextContent(
        'Heading 2',
      ),
    )
  },
})

export const Search = meta.story({
  play: async ({ canvasElement }) => {
    const picker = await openPicker(canvasElement, 'Bring a jacket.')
    await userEvent.keyboard('list')
    await waitFor(() => expect(picker.getAllByRole('option')).toHaveLength(2))
  },
})

/** Point out how large the table is, or use the arrow keys. */
export const TableSize = meta.story({
  play: async ({ canvasElement }) => {
    const picker = await openPicker(canvasElement, 'Bring a jacket.')
    await userEvent.keyboard('table{Enter}')
    const grid = await picker.findByRole('button', {
      name: 'Table size: 3 × 3',
    })
    await waitFor(() => expect(grid).toHaveFocus())
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowDown}')
    await picker.findByRole('button', { name: 'Table size: 5 × 4' })
  },
})

/** Escape goes back from the size to the search as it was. */
export const BackToBlocks = meta.story({
  play: async ({ canvasElement }) => {
    const picker = await openPicker(canvasElement, 'Bring a jacket.')
    await userEvent.keyboard('table{Enter}')
    const grid = await picker.findByRole('button', { name: /Table size/u })
    await waitFor(() => expect(grid).toHaveFocus())
    await userEvent.keyboard('{Escape}')
    const search = await picker.findByRole('combobox')
    await waitFor(() => expect(search).toHaveFocus())
    expect(search).toHaveValue('table')
  },
})

/** In the middle of the window, where the blocks fit on neither side and the shorter size picker on both. */
export const StaysOnItsSide = meta.story({
  decorators: [
    (Story) => (
      <div style={MIDDLE}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const picker = await openPicker(canvasElement, 'Bring a jacket.')
    const popup = await findPicker()
    const { side } = popup.dataset
    expect(side).toMatch(/top|bottom/u)
    await userEvent.click(picker.getByRole('option', { name: 'Table' }))
    await atRest(await picker.findByRole('button', { name: /Table size/u }))
    expect(popup.dataset['side']).toBe(side)
  },
})

export const AddsTable = meta.story({
  play: async ({ canvasElement }) => {
    const picker = await openPicker(
      canvasElement,
      'Three days out of the old harbour.',
    )
    await userEvent.click(picker.getByRole('option', { name: 'Table' }))
    await userEvent.click(
      await picker.findByRole('checkbox', { name: 'Header row' }),
    )
    const grid = picker.getByRole('button', { name: /Table size/u })
    await atRest(grid)
    await clickAt(grid.children[2 * 8 + 3]!)
    await waitFor(() =>
      expect(tableTexts(canvasElement).map((texts) => texts.length)).toEqual([
        4, 4, 4,
      ]),
    )
    expect(canvasElement.querySelector('th')).toBeNull()
  },
})

/** An image comes from the gallery. */
export const PicksImage = meta.story({
  play: async ({ canvasElement }) => {
    const picker = await openPicker(canvasElement, 'Along the coast')
    await userEvent.click(picker.getByRole('option', { name: 'Image' }))
    await waitFor(() =>
      expect(
        onPage().queryByRole('dialog', { name: 'Add a block' }),
      ).not.toBeInTheDocument(),
    )
    const gallery = await onPage().findByRole('dialog', {
      name: 'Select an asset',
    })
    await within(gallery).findByText('Sunset')
  },
})

export const RightToLeft = meta.story({
  args: {
    dir: 'rtl',
    html: '<p>שלושה ימים מהנמל הישן.</p><p>קחו מעיל.</p>',
  },
  play: async ({ canvasElement }) => {
    const block = await within(canvasElement).findByText('קחו מעיל.')
    await hoverContent(block)
    const { left } = (await findControl('Add a block')).getBoundingClientRect()
    expect(left).toBeGreaterThanOrEqual(block.getBoundingClientRect().right)
  },
})
