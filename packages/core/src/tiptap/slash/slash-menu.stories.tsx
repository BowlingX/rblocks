'use client'

import { EditorContent } from '@tiptap/react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import type { RichTextAssetsMeta, SingleBlockConfig } from '#schema'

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
  assets?: RichTextAssetsMeta | null
  slashHint?: string | null
  placeholder?: string | null
}

const DEFAULT_HTML = '<p>Lorem ipsum dolor sit amet</p><p></p>'

function Harness({
  initialHtml = DEFAULT_HTML,
  singleBlock = null,
  assets = null,
  slashHint = null,
  placeholder = null,
}: HarnessProps) {
  const editor = useTestEditor({
    initialHtml,
    singleBlock,
    assets,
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
        assets={assets}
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
    expect(editor.querySelector('img[src*="asset-sunset"]')).not.toBeNull()
  })
}

/**
 * Typing "/" on an empty line opens the command list while the editor keeps
 * focus.
 */
export const OpensOnSlash = meta.story({
  args: { assets: MEDIA_ASSETS },
  play: async ({ canvasElement }) => {
    const { editor } = await openSlashMenu(canvasElement)

    await expect(await findListbox()).toBeVisible()
    await expect(
      await inMenu().findByRole('option', { name: 'Image' }),
    ).toBeVisible()
    await expect(
      await inMenu().findByRole('option', { name: 'Video' }),
    ).toBeVisible()
    expect(editor.ownerDocument.activeElement).toBe(editor)
  },
})

/** The query after "/" filters the list. */
export const FiltersWhileTyping = meta.story({
  args: { assets: MEDIA_ASSETS },
  play: async ({ canvasElement }) => {
    const { user } = await openSlashMenu(canvasElement)
    await user.keyboard('vid')

    await expect(
      await inMenu().findByRole('option', { name: 'Video' }),
    ).toBeVisible()
    expect(inMenu().queryByRole('option', { name: 'Image' })).toBeNull()
  },
})

/** ArrowDown moves the highlight and wraps around at the end of the list. */
export const KeyboardNavigationWraps = meta.story({
  args: { assets: MEDIA_ASSETS },
  play: async ({ canvasElement }) => {
    const { user } = await openSlashMenu(canvasElement)
    await findListbox()

    const expectHighlighted = (name: string) =>
      waitFor(() => {
        expect(
          inMenu().getByRole('option', { name, selected: true }),
        ).toBeVisible()
      })

    await expectHighlighted('Image')
    await user.keyboard('{ArrowDown}')
    await expectHighlighted('Video')
    await user.keyboard('{ArrowDown}')
    await expectHighlighted('Image')
  },
})

/**
 * Enter opens the gallery for the highlighted command; picking an image
 * inserts the asset and the "/query" text is gone.
 */
export const KeyboardSelectInsertsAsset = meta.story({
  parameters: { a11y: { test: 'todo' } },
  args: { assets: IMAGE_ASSETS },
  beforeEach({ msw }) {
    msw.use(...galleryStoryHandlers)
  },
  decorators: [withGalleryProviders],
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
  parameters: { a11y: { test: 'todo' } },
  args: { assets: IMAGE_ASSETS },
  beforeEach({ msw }) {
    msw.use(...galleryStoryHandlers)
  },
  decorators: [withGalleryProviders],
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

/** Without insertable asset kinds "/" types a literal slash — no menu. */
export const NoMenuWithoutAssets = meta.story({
  args: {},
  play: async ({ canvasElement }) => {
    const { editor } = await openSlashMenu(canvasElement)

    expect(queryListbox()).toBeNull()
    expect(editor.textContent).toContain('/')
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
    await waitFor(() => {
      const empty = canvasElement.querySelector<HTMLElement>('p.is-empty')
      expect(empty?.dataset['placeholder']).toBe(EMPTY_PLACEHOLDER)
    })

    const editor = await clickEmptyEditorLine(canvasElement)
    await waitFor(() => {
      const empty = editor.querySelector<HTMLElement>('p.is-empty')
      expect(empty?.dataset['placeholder']).toBe(SLASH_HINT)
    })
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
    await waitFor(() => {
      const empty = canvasElement.querySelector<HTMLElement>('p.is-empty')
      expect(empty?.dataset['placeholder']).toBe('')
    })
  },
})

/** With content present, only the caret's empty line shows the slash hint. */
export const PlaceholderOnCurrentLine = meta.story({
  args: { assets: IMAGE_ASSETS, slashHint: SLASH_HINT },
  play: async ({ canvasElement }) => {
    await waitFor(() => {
      const empty = canvasElement.querySelector<HTMLElement>('p.is-empty')
      expect(empty?.dataset['placeholder']).toBe('')
    })

    const editor = await clickEmptyEditorLine(canvasElement)
    await waitFor(() => {
      const empty = editor.querySelector<HTMLElement>('p.is-empty')
      expect(empty?.dataset['placeholder']).toBe(SLASH_HINT)
    })
  },
})

/** Moving focus out of the editor hides the caret-line slash hint. */
export const PlaceholderHidesOnBlur = meta.story({
  args: { assets: IMAGE_ASSETS, slashHint: SLASH_HINT },
  play: async ({ canvasElement }) => {
    const editor = await clickEmptyEditorLine(canvasElement)
    await waitFor(() => {
      const empty = editor.querySelector<HTMLElement>('p.is-empty')
      expect(empty?.dataset['placeholder']).toBe(SLASH_HINT)
    })

    editor.blur()
    await waitFor(() => {
      const empty = editor.querySelector<HTMLElement>('p.is-empty')
      expect(empty?.dataset['placeholder']).toBe('')
    })
  },
})
