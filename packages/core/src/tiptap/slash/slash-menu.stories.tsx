'use client'

import type { RequestHandler } from 'msw'

import { EditorContent } from '@tiptap/react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import type {
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextTablesMeta,
  SingleBlockConfig,
} from '#schema'

import preview from '#.storybook/preview'
import {
  galleryStoryHandlers,
  withGalleryProviders,
} from '#tiptap/__fixtures__/asset-gallery-story-fixtures.jsx'
import { clickEmptyEditorLine } from '#tiptap/__fixtures__/click-empty-editor-line.js'
import { useTestEditor } from '#tiptap/__fixtures__/use-test-editor.js'
import { usePortalContainer } from '#ui/theme'

import { RichtextSlashMenu } from './richtext-slash-menu.js'

interface HarnessProps {
  initialHtml?: string
  singleBlock?: SingleBlockConfig | null
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta | null
  tables?: RichTextTablesMeta | null
  slashHint?: string | null
  placeholder?: string | null
}

const DEFAULT_HTML = '<p>Lorem ipsum dolor sit amet</p><p></p>'

function Harness({
  initialHtml = DEFAULT_HTML,
  singleBlock = null,
  features,
  assets = null,
  tables = null,
  slashHint = null,
  placeholder = null,
}: HarnessProps) {
  const editor = useTestEditor({
    initialHtml,
    singleBlock,
    features,
    assets,
    tables,
    slashHint,
    placeholder,
  })
  const portalContainer = usePortalContainer()
  return (
    <div style={{ padding: 16 }}>
      <EditorContent editor={editor} />
      <RichtextSlashMenu
        editor={editor}
        singleBlock={singleBlock}
        features={features}
        assets={assets}
        tables={tables}
        appendTo={portalContainer}
        pluginKey="story-slash"
      />
    </div>
  )
}

const meta = preview.meta({
  title: 'TipTap/RichtextSlashMenu',
  component: Harness,
})

const inMenu = () => within(document.body)
const findListbox = () =>
  inMenu().findByRole('listbox', { name: /insert block/iu })
const queryListbox = () =>
  inMenu().queryByRole('listbox', { name: /insert block/iu })

const IMAGE_ASSETS: RichTextAssetsMeta = {
  accept: ['image'],
  image: { widths: [400, 800] },
}

const MEDIA_ASSETS: RichTextAssetsMeta = {
  accept: ['image', 'video'],
  image: { widths: [400, 800] },
}

const SLASH_HINT = "Write, type '/' for commands…"
const EMPTY_PLACEHOLDER = 'Start writing…'

async function openSlashMenu(canvasElement: HTMLElement) {
  const user = userEvent.setup()
  const editor = await clickEmptyEditorLine(canvasElement)
  await user.keyboard('/')
  return { user, editor }
}

async function pickSunset(
  user: ReturnType<typeof userEvent.setup>,
  editor: HTMLElement,
) {
  await user.click(
    await inMenu().findByText('Sunset', undefined, { timeout: 10_000 }),
  )
  await waitFor(() => {
    const image = editor.querySelector('img[src*="asset-sunset"]')
    expect(image).toHaveStyle({ userSelect: 'none' })
  })
}

const expectPlaceholder = (root: HTMLElement, text: string) =>
  waitFor(() => {
    const empty = root.querySelector<HTMLElement>('p.is-empty')
    expect(empty?.dataset['placeholder']).toBe(text)
  })

const galleryStory = {
  parameters: { a11y: { test: 'todo' as const } },
  args: { assets: IMAGE_ASSETS },
  beforeEach: ({
    msw,
  }: {
    msw: { use: (...handlers: RequestHandler[]) => void }
  }) => msw.use(...galleryStoryHandlers),
  decorators: [withGalleryProviders],
}

const expectHighlighted = (name: string) =>
  waitFor(() => {
    expect(inMenu().getByRole('option', { name, selected: true })).toBeVisible()
  })

const optionNames = () =>
  inMenu()
    .getAllByRole('option')
    .map((option) => option.querySelector('span')?.textContent)

/**
 * Everything the field takes, text under "Basic blocks" and assets under
 * "Media", with what to type at the start of a line on the right. The slash
 * stands on a pill that asks to type on; the text keeps the focus.
 */
export const OpensOnSlash = meta.story({
  args: { assets: MEDIA_ASSETS, tables: {} },
  play: async ({ canvasElement }) => {
    const { editor } = await openSlashMenu(canvasElement)

    await expect(await findListbox()).toBeVisible()
    expect(optionNames()).toEqual([
      'Text',
      'Heading 1',
      'Heading 2',
      'Heading 3',
      'Bulleted list',
      'Numbered list',
      'Quote',
      'Code block',
      'Table',
      'Image',
      'Video',
    ])
    expect(inMenu().getByText('###')).toBeVisible()
    expect(editor.querySelector('[data-hint="Type to search"]')).toBeVisible()
    expect(editor.ownerDocument.activeElement).toBe(editor)
  },
})

/** A field without assets, tables and headings offers what it has. */
export const FewBlocks = meta.story({
  args: { features: ['bold', 'bulletList', 'orderedList'] },
  play: async ({ canvasElement }) => {
    await openSlashMenu(canvasElement)
    await findListbox()
    expect(optionNames()).toEqual(['Text', 'Bulleted list', 'Numbered list'])
  },
})

/** What is typed after "/" finds blocks by name or by another word for them, best match first; the hint goes. */
export const FiltersWhileTyping = meta.story({
  args: { assets: MEDIA_ASSETS, tables: {} },
  play: async ({ canvasElement }) => {
    const { user, editor } = await openSlashMenu(canvasElement)
    await user.keyboard('vid')
    await waitFor(() => expect(optionNames()).toEqual(['Video']))
    expect(editor.querySelector('[data-hint]')).toBeNull()

    await user.keyboard('{Backspace}{Backspace}{Backspace}h2')
    await waitFor(() => expect(optionNames()).toEqual(['Heading 2']))
  },
})

/** The arrow keys go through all groups and wrap around at the ends. */
export const KeyboardNavigationWraps = meta.story({
  args: { assets: MEDIA_ASSETS },
  play: async ({ canvasElement }) => {
    const { user } = await openSlashMenu(canvasElement)
    await findListbox()

    await expectHighlighted('Text')
    await user.keyboard('{ArrowUp}')
    await expectHighlighted('Video')
    await user.keyboard('{ArrowUp}')
    await expectHighlighted('Image')
    await user.keyboard('{ArrowDown}{ArrowDown}')
    await expectHighlighted('Text')
  },
})

/** A text block takes the place of the empty line, and typing goes on in it. */
export const TurnsLineIntoHeading = meta.story({
  play: async ({ canvasElement }) => {
    const { user, editor } = await openSlashMenu(canvasElement)
    await user.keyboard('h2')
    await expectHighlighted('Heading 2')
    await user.keyboard('{Enter}')
    await user.keyboard('Chapter')

    await waitFor(() =>
      expect(editor.querySelector('h2')).toHaveTextContent('Chapter'),
    )
    expect(editor.querySelectorAll('p')).toHaveLength(1)
  },
})

/** After text on the same line, the block goes below it. */
export const AddsBelowText = meta.story({
  args: { initialHtml: '<p></p>' },
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const editor = await clickEmptyEditorLine(canvasElement)
    await user.keyboard('Shopping /bul')
    await user.click(
      await inMenu().findByRole('option', { name: 'Bulleted list' }),
    )
    await user.keyboard('Milk')

    await waitFor(() =>
      expect(editor.querySelector('li')).toHaveTextContent('Milk'),
    )
    expect(editor.querySelector('p')?.textContent.trim()).toBe('Shopping')
  },
})

/** A table comes with three rows, three columns and a header, the caret in its first cell. */
export const AddsTable = meta.story({
  args: { tables: {} },
  play: async ({ canvasElement }) => {
    const { user, editor } = await openSlashMenu(canvasElement)
    await user.click(await inMenu().findByRole('option', { name: 'Table' }))
    await user.keyboard('Pier{Tab}Depth{Tab}Length')

    await waitFor(() =>
      expect(
        [...editor.querySelectorAll('th')].map((cell) => cell.textContent),
      ).toEqual(['Pier', 'Depth', 'Length']),
    )
    expect(editor.querySelectorAll('tr')).toHaveLength(3)
  },
})

/** The row at the bottom closes the menu like Escape and keeps the slash. */
export const CloseRow = meta.story({
  play: async ({ canvasElement }) => {
    const { user, editor } = await openSlashMenu(canvasElement)
    await user.click(await inMenu().findByText('Close menu'))
    await waitFor(() => expect(queryListbox()).toBeNull())
    expect(editor.querySelector('[data-hint]')).toBeNull()
    expect(editor.textContent).toContain('/')
    expect(editor.ownerDocument.activeElement).toBe(editor)
  },
})

/**
 * Enter opens the gallery for the highlighted command; picking an image
 * inserts the asset and the "/query" text is gone.
 */
export const KeyboardSelectInsertsAsset = meta.story({
  ...galleryStory,
  play: async ({ canvasElement }) => {
    const { user, editor } = await openSlashMenu(canvasElement)
    await user.keyboard('im')
    await findListbox()
    await user.keyboard('{Enter}')

    await pickSunset(user, editor)
    expect(editor.textContent).not.toContain('/im')
    expect(editor.textContent).toContain('Lorem ipsum dolor sit amet')
  },
})

/** Clicking a command with the mouse inserts through the gallery as well. */
export const MouseSelectOpensGallery = meta.story({
  ...galleryStory,
  play: async ({ canvasElement }) => {
    const { user, editor } = await openSlashMenu(canvasElement)
    await user.click(await inMenu().findByRole('option', { name: 'Image' }))

    await pickSunset(user, editor)
    expect(editor.textContent).not.toContain('/')
  },
})

/**
 * Escape closes the menu but keeps the typed text; the session stays
 * dismissed until the slash is removed and retyped.
 */
export const EscapeClosesAndKeepsText = meta.story({
  args: { assets: MEDIA_ASSETS },
  play: async ({ canvasElement }) => {
    const { user, editor } = await openSlashMenu(canvasElement)
    await findListbox()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(queryListbox()).toBeNull())
    expect(editor.textContent).toContain('/')
    expect(editor.ownerDocument.activeElement).toBe(editor)

    await user.keyboard('im')
    expect(queryListbox()).toBeNull()

    await user.keyboard('{Backspace}{Backspace}{Backspace}/')
    await expect(await findListbox()).toBeVisible()
  },
})

/** Three consecutive non-matching characters dismiss the session. */
export const NoResultsAutoDismiss = meta.story({
  args: { assets: MEDIA_ASSETS },
  play: async ({ canvasElement }) => {
    const { user, editor } = await openSlashMenu(canvasElement)
    await user.keyboard('zz')
    await expect(await inMenu().findByText('No results')).toBeVisible()

    await user.keyboard('z')
    await waitFor(() => expect(queryListbox()).toBeNull())
    expect(editor.textContent).toContain('/zzz')
  },
})

/** A field of one block takes no others, so "/" is a slash. */
export const NoMenuInSingleBlock = meta.story({
  args: { singleBlock: { tag: 'heading' }, initialHtml: '<h2></h2>' },
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const heading = await waitFor(() => {
      const element = canvasElement.querySelector<HTMLElement>('h2')
      expect(element).not.toBeNull()
      return element!
    })
    await user.click(heading)
    await user.keyboard('/')

    expect(queryListbox()).toBeNull()
    expect(heading.textContent).toContain('/')
  },
})

/**
 * A completely empty editor shows the configured placeholder while resting
 * and swaps it for the slash hint once focused.
 */
export const PlaceholderOnEmptyEditor = meta.story({
  args: {
    assets: IMAGE_ASSETS,
    slashHint: SLASH_HINT,
    placeholder: EMPTY_PLACEHOLDER,
    initialHtml: '<p></p>',
  },
  play: async ({ canvasElement }) => {
    await expectPlaceholder(canvasElement, EMPTY_PLACEHOLDER)

    const editor = await clickEmptyEditorLine(canvasElement)
    await expectPlaceholder(editor, SLASH_HINT)
  },
})

/** Without a configured placeholder, an empty resting editor shows nothing. */
export const NoPlaceholderConfigured = meta.story({
  args: {
    assets: IMAGE_ASSETS,
    slashHint: SLASH_HINT,
    initialHtml: '<p></p>',
  },
  play: async ({ canvasElement }) => {
    await expectPlaceholder(canvasElement, '')
  },
})

/** With content present, only the caret's empty line shows the slash hint. */
export const PlaceholderOnCurrentLine = meta.story({
  args: { assets: IMAGE_ASSETS, slashHint: SLASH_HINT },
  play: async ({ canvasElement }) => {
    await expectPlaceholder(canvasElement, '')

    const editor = await clickEmptyEditorLine(canvasElement)
    await expectPlaceholder(editor, SLASH_HINT)
  },
})

/** Moving focus out of the editor hides the caret-line slash hint. */
export const PlaceholderHidesOnBlur = meta.story({
  args: { assets: IMAGE_ASSETS, slashHint: SLASH_HINT },
  play: async ({ canvasElement }) => {
    const editor = await clickEmptyEditorLine(canvasElement)
    await expectPlaceholder(editor, SLASH_HINT)

    editor.blur()
    await expectPlaceholder(editor, '')
  },
})
