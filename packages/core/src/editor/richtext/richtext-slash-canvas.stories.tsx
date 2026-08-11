'use client'

import type { ReactNode } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  type ComponentRegistry,
  type SchemaRegistry,
  PageRenderer,
  createPageDocument,
} from '#cms'
import { useRichTextEditingStore } from '#editor'
import { defineComponent, field, type PropsOf } from '#schema'
import {
  galleryStoryHandlers,
  withGalleryProviders,
} from '#tiptap/__fixtures__/asset-gallery-story-fixtures.jsx'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'

import { getActiveEditorStore } from '../editor-store-context.js'
import {
  dispatchPointerMoveAt,
  screenCenter,
  startInlineEditing,
  waitForCanvasIframe,
} from './__fixtures__/canvas-play.js'
import { CanvasRichtextStoryShell } from './__fixtures__/canvas-story-shell.js'

const slashSchema = defineComponent({
  type: 'slashRichTextBlock',
  props: field.object({
    content: field.richtext({
      label: 'Content',
      assets: { accept: ['image'], image: { widths: [400, 800] } },
    }),
  }),
})

type SlashProps = PropsOf<typeof slashSchema>

function SlashBlock({ content }: SlashProps) {
  return <div style={{ padding: 16 }}>{content as ReactNode}</div>
}

const schemaRegistry = {
  slashRichTextBlock: slashSchema,
} satisfies SchemaRegistry

const componentRegistry: ComponentRegistry<typeof schemaRegistry> = {
  slashRichTextBlock: { schema: slashSchema, component: SlashBlock },
}

function createSlashDocument() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: schemaRegistry })
  const nodeId = doc.addNode('root', 'slashRichTextBlock', {
    content: pm.doc(pm.p('Alpha'), pm.p('')),
  })
  return { ydoc, doc, nodeId }
}

const insertSetup = createSlashDocument()
const escapeSetup = createSlashDocument()
const dialogSetup = createSlashDocument()
const hoverSetup = createSlashDocument()

const undoManagerDoc = new Y.Doc()
const storyUndoManager = new Y.UndoManager(undoManagerDoc.getMap('undo'))

function StoryWrapper({
  setup,
  iframeId,
}: {
  setup: ReturnType<typeof createSlashDocument>
  iframeId: string
}) {
  return (
    <CanvasRichtextStoryShell
      doc={setup.doc}
      undoManager={storyUndoManager}
      iframeId={iframeId}
    >
      <PageRenderer doc={setup.doc} registry={componentRegistry} />
    </CanvasRichtextStoryShell>
  )
}

const meta = preview.meta({
  title: 'Editor/RichText Slash Commands',
  parameters: { layout: 'fullscreen' },
})

const inParent = () => within(document.body)
const findListbox = () =>
  inParent().findByRole('listbox', { name: /insert block/iu })
const queryListbox = () =>
  inParent().queryByRole('listbox', { name: /insert block/iu })

/**
 * Selecting a slash command with the mouse must keep the inline editing
 * session alive, insert the picked asset into the live fragment and restore
 * focus to the in-iframe editor once the gallery closes.
 */
export const ClickInsertKeepsEditingSession = meta.story({
  render: () => <StoryWrapper setup={insertSetup} iframeId="slash-canvas-a" />,
  beforeEach({ msw }) {
    msw.use(...galleryStoryHandlers)
  },
  decorators: [withGalleryProviders],
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const iframeEl = await waitForCanvasIframe(canvasElement)
    const editable = await startInlineEditing(
      canvasElement,
      iframeEl,
      'content',
    )
    const innerUser = userEvent.setup({ document: iframeEl.contentDocument! })

    await innerUser.keyboard('/')
    await findListbox()

    await user.click(await inParent().findByRole('option', { name: 'Image' }))
    expect(useRichTextEditingStore.getState().isEditing).toBe(true)

    await user.click(
      await inParent().findByText('Sunset', undefined, { timeout: 10_000 }),
    )

    const fragment = useRichTextEditingStore.getState().fragment
    await waitFor(() => {
      if (!fragment?.toString().includes('asset-sunset')) {
        throw new Error('asset not inserted into the live fragment')
      }
    })
    expect(useRichTextEditingStore.getState().isEditing).toBe(true)

    await waitFor(() => {
      expect(iframeEl.contentDocument?.activeElement).toBe(editable)
    })
    useRichTextEditingStore.getState().stopEditing()
    iframeEl.blur()
  },
})

/**
 * The first Escape only dismisses the slash menu; the editing session ends
 * on the second Escape.
 */
export const EscapeClosesMenuThenSession = meta.story({
  render: () => <StoryWrapper setup={escapeSetup} iframeId="slash-canvas-b" />,
  play: async ({ canvasElement }) => {
    const iframeEl = await waitForCanvasIframe(canvasElement)
    await startInlineEditing(canvasElement, iframeEl, 'content')
    const innerUser = userEvent.setup({ document: iframeEl.contentDocument! })

    await innerUser.keyboard('/')
    await findListbox()

    await innerUser.keyboard('{Escape}')
    await waitFor(() => expect(queryListbox()).toBeNull())
    expect(useRichTextEditingStore.getState().isEditing).toBe(true)

    await innerUser.keyboard('{Escape}')
    await waitFor(() => {
      expect(useRichTextEditingStore.getState().isEditing).toBe(false)
    })
    iframeEl.blur()
  },
})

/**
 * Closing the gallery without picking keeps the session alive and returns
 * focus to the in-iframe editor.
 */
export const DialogCloseRestoresFocus = meta.story({
  render: () => <StoryWrapper setup={dialogSetup} iframeId="slash-canvas-c" />,
  beforeEach({ msw }) {
    msw.use(...galleryStoryHandlers)
  },
  decorators: [withGalleryProviders],
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const iframeEl = await waitForCanvasIframe(canvasElement)
    const editable = await startInlineEditing(
      canvasElement,
      iframeEl,
      'content',
    )
    const innerUser = userEvent.setup({ document: iframeEl.contentDocument! })

    await innerUser.keyboard('/')
    await findListbox()
    await innerUser.keyboard('{Enter}')

    const dialog = await inParent().findByRole('dialog', undefined, {
      timeout: 10_000,
    })
    await user.click(within(dialog).getByRole('button', { name: /close/iu }))

    await waitFor(() => {
      expect(inParent().queryByRole('dialog')).toBeNull()
    })
    expect(useRichTextEditingStore.getState().isEditing).toBe(true)
    await waitFor(() => {
      expect(iframeEl.contentDocument?.activeElement).toBe(editable)
    })
    useRichTextEditingStore.getState().stopEditing()
    iframeEl.blur()
  },
})

/**
 * Moving the pointer over a richtext field populates both the element hover
 * (editor store) and the richtext hover (richtext store) from a single
 * hit-test pass.
 */
export const HoverDetectsRichTextField = meta.story({
  render: () => <StoryWrapper setup={hoverSetup} iframeId="slash-canvas-d" />,
  play: async ({ canvasElement }) => {
    const iframeEl = await waitForCanvasIframe(canvasElement)
    const iframeDoc = iframeEl.contentDocument!
    const field = await waitFor(() => {
      const el = iframeDoc.querySelector<HTMLElement>(
        '[data-richtext-field="content"] .ProseMirror',
      )
      if (!el) throw new Error('richtext field editor missing')
      return el
    })

    await waitFor(
      () => {
        const { x, y } = screenCenter(iframeEl, field)
        const target =
          canvasElement.ownerDocument.elementFromPoint(x, y) ?? window
        dispatchPointerMoveAt(target, x, y)

        expect(getActiveEditorStore().getState().hoveredNodeId).toBe(
          hoverSetup.nodeId,
        )
        const hovered = useRichTextEditingStore.getState().hoveredRichText
        expect(hovered.nodeId).toBe(hoverSetup.nodeId)
        expect(hovered.fieldPath).toBe('content')
        expect(hovered.rect).not.toBeNull()
      },
      { timeout: 8000, interval: 250 },
    )

    getActiveEditorStore().getState().setHovered(null)
    useRichTextEditingStore.getState().setRichTextHovered(null)
  },
})
