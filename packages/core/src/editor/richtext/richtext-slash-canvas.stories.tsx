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
import { defineComponent, field, type PropsOf } from '#schema'
import {
  galleryStoryHandlers,
  withGalleryProviders,
} from '#tiptap/__fixtures__/asset-gallery-story-fixtures.jsx'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import { dragWithDragImage } from '#ui/__fixtures__/drag-events.js'

import { getActiveEditorStore } from '../editor-store-context.js'
import {
  dispatchPointerMoveAt,
  pressArrowDownInIframe,
  screenCenter,
  selectRangeInIframe,
  startInlineEditing,
  waitForCanvasIframe,
} from './__fixtures__/canvas-play.js'
import { CanvasRichtextStoryShell } from './__fixtures__/canvas-story-shell.js'
import { editorRichTextActivation } from './editor-richtext-activation.js'
import { getActiveRichTextEditingStore } from './richtext-store-context.js'

const contentField = (figure?: boolean) =>
  field.richtext({
    label: 'Content',
    assets: { accept: ['image'], image: { widths: [400, 800] } },
    figure,
  })

const slashSchema = defineComponent({
  type: 'slashRichTextBlock',
  props: field.object({ content: contentField() }),
})

const figureSchema = defineComponent({
  type: 'figureRichTextBlock',
  props: field.object({ content: contentField(true) }),
})

type SlashProps = PropsOf<typeof slashSchema>

function SlashBlock({ content }: SlashProps) {
  return <div style={{ padding: 16 }}>{content as ReactNode}</div>
}

const schemaRegistry = {
  slashRichTextBlock: slashSchema,
  figureRichTextBlock: figureSchema,
} satisfies SchemaRegistry

const componentRegistry: ComponentRegistry<typeof schemaRegistry> = {
  slashRichTextBlock: { schema: slashSchema, component: SlashBlock },
  figureRichTextBlock: { schema: figureSchema, component: SlashBlock },
}

function createSlashDocument(
  content = pm.doc(pm.p('Alpha'), pm.p('')),
  type: keyof typeof schemaRegistry = 'slashRichTextBlock',
) {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: schemaRegistry })
  const nodeId = doc.addNode('root', type, { content })
  return { ydoc, doc, nodeId }
}

const insertSetup = createSlashDocument()
const escapeSetup = createSlashDocument()
const dialogSetup = createSlashDocument()
const hoverSetup = createSlashDocument()
const assetContent = pm.doc(pm.p('Alpha'), pm.asset('asset-sunset'))
const activationSetup = createSlashDocument(assetContent)
const assetDragSetup = createSlashDocument(assetContent)
const createCaptionDocument = (caption: string | false) =>
  createSlashDocument(
    pm.doc(
      pm.p('Alpha'),
      pm.asset('asset-sunset', 'image', { caption }),
      pm.p('Omega'),
    ),
    'figureRichTextBlock',
  )
const captionSetup = createCaptionDocument('Harbour at dawn')
const captionOffSetup = createCaptionDocument(false)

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
      <PageRenderer
        doc={setup.doc}
        registry={componentRegistry}
        richTextActivation={editorRichTextActivation}
      />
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

async function openSlashMenu(
  canvasElement: HTMLElement,
  iframeEl: HTMLIFrameElement,
) {
  const editable = await startInlineEditing(canvasElement, iframeEl, 'content')
  const innerUser = userEvent.setup({ document: iframeEl.contentDocument! })
  await innerUser.keyboard('/')
  await findListbox()
  return { editable, innerUser }
}

async function selectAssetBelowFirstLine(
  canvasElement: HTMLElement,
  iframeEl: HTMLIFrameElement,
) {
  const editable = await startInlineEditing(canvasElement, iframeEl, 'content')
  selectRangeInIframe(editable.querySelector('p')!.firstChild!, 5, 5)
  pressArrowDownInIframe(editable)
  await waitFor(() => {
    expect(editable.querySelector('.ProseMirror-selectednode')).not.toBeNull()
  })
  return editable
}

function stopEditing(iframeEl: HTMLIFrameElement) {
  getActiveRichTextEditingStore().getState().stopEditing()
  iframeEl.blur()
}

async function expectSessionRestored(
  iframeEl: HTMLIFrameElement,
  editable: Element,
) {
  expect(getActiveRichTextEditingStore().getState().isEditing).toBe(true)
  await waitFor(() => {
    expect(iframeEl.contentDocument?.activeElement).toBe(editable)
  })
  stopEditing(iframeEl)
}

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
    const { editable } = await openSlashMenu(canvasElement, iframeEl)

    await user.click(await inParent().findByRole('option', { name: 'Image' }))
    expect(getActiveRichTextEditingStore().getState().isEditing).toBe(true)

    await user.click(
      await inParent().findByText('Sunset', undefined, { timeout: 10_000 }),
    )

    const fragment = getActiveRichTextEditingStore().getState().fragment
    await waitFor(() => {
      if (!fragment?.toString().includes('asset-sunset')) {
        throw new Error('asset not inserted into the live fragment')
      }
    })
    await expectSessionRestored(iframeEl, editable)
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
    const { innerUser } = await openSlashMenu(canvasElement, iframeEl)

    await innerUser.keyboard('{Escape}')
    await waitFor(() => expect(queryListbox()).toBeNull())
    expect(getActiveRichTextEditingStore().getState().isEditing).toBe(true)

    await innerUser.keyboard('{Escape}')
    await waitFor(() => {
      expect(getActiveRichTextEditingStore().getState().isEditing).toBe(false)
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
    const { editable, innerUser } = await openSlashMenu(canvasElement, iframeEl)
    await innerUser.keyboard('{Enter}')

    const dialog = await inParent().findByRole('dialog', undefined, {
      timeout: 10_000,
    })
    await user.click(within(dialog).getByRole('button', { name: /close/iu }))

    await waitFor(() => {
      expect(inParent().queryByRole('dialog')).toBeNull()
    })
    await expectSessionRestored(iframeEl, editable)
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
        const hovered =
          getActiveRichTextEditingStore().getState().hoveredRichText
        expect(hovered.nodeId).toBe(hoverSetup.nodeId)
        expect(hovered.fieldPath).toBe('content')
        expect(hovered.rect).not.toBeNull()
      },
      { timeout: 8000, interval: 250 },
    )

    getActiveEditorStore().getState().setHovered(null)
    getActiveRichTextEditingStore().getState().setRichTextHovered(null)
  },
})

/**
 * Activating and leaving inline editing keeps the rendered DOM, so media
 * inside the field is never remounted.
 */
export const ActivationKeepsRenderedNodes = meta.story({
  render: () => (
    <StoryWrapper setup={activationSetup} iframeId="slash-canvas-e" />
  ),
  play: async ({ canvasElement }) => {
    const iframeEl = await waitForCanvasIframe(canvasElement)
    const iframeDoc = iframeEl.contentDocument!
    const rendered = await waitFor(() => {
      const paragraph = iframeDoc.querySelector(
        '[data-richtext-field="content"] p',
      )
      const asset = iframeDoc.querySelector(
        '[data-richtext-field="content"] [data-node-view-wrapper]',
      )
      if (!paragraph || !asset) throw new Error('field content missing')
      return [paragraph, asset]
    })

    await startInlineEditing(canvasElement, iframeEl, 'content')
    for (const node of rendered) expect(node.isConnected).toBe(true)

    getActiveRichTextEditingStore().getState().stopEditing()
    await waitFor(() => {
      expect(
        iframeDoc.querySelector(
          '[data-richtext-field="content"] [contenteditable="true"]',
        ),
      ).toBeNull()
    })
    for (const node of rendered) expect(node.isConnected).toBe(true)
    iframeEl.blur()
  },
})

/**
 * Dragging an asset uses the canvas label preview instead of an unscaled
 * clone of the node, also after another editor (e.g. the sidebar) rebuilt the
 * field content, and dropping it inside the field keeps the editing session.
 */
export const AssetDragUsesLabelPreview = meta.story({
  render: () => (
    <StoryWrapper setup={assetDragSetup} iframeId="slash-canvas-f" />
  ),
  play: async ({ canvasElement }) => {
    const iframeEl = await waitForCanvasIframe(canvasElement)
    await startInlineEditing(canvasElement, iframeEl, 'content')
    const iframeDoc = iframeEl.contentDocument!
    const dragHandle = await waitFor(() => {
      const el = iframeDoc.querySelector<HTMLElement>(
        '[data-richtext-field="content"] [data-drag-handle]',
      )
      if (!el) throw new Error('asset drag handle missing')
      return el
    })
    const paragraph = iframeDoc.querySelector<HTMLElement>(
      '[data-richtext-field="content"] p',
    )!
    getActiveEditorStore().getState().setSelected({
      iframeId: 'slash-canvas-f',
      nodeId: assetDragSetup.nodeId,
      isSymbol: false,
      rect: null,
    })

    expect((await dragWithDragImage(dragHandle, paragraph))?.textContent).toBe(
      'Image',
    )

    const fragment = getActiveRichTextEditingStore().getState().fragment!
    const firstText = (fragment.get(0) as Y.XmlElement).get(0) as Y.XmlText
    firstText.insert(0, 'Remote ')
    expect((await dragWithDragImage(dragHandle, paragraph))?.textContent).toBe(
      'Image',
    )
    expect(getActiveEditorStore().getState().selectedNodeId).toBe(
      assetDragSetup.nodeId,
    )
    expect(getActiveRichTextEditingStore().getState().isEditing).toBe(true)

    stopEditing(iframeEl)
  },
})

/** ArrowDown on a selected asset puts the caret at the end of its caption. */
export const ArrowDownEntersAssetCaption = meta.story({
  render: () => <StoryWrapper setup={captionSetup} iframeId="slash-canvas-g" />,
  play: async ({ canvasElement }) => {
    const iframeEl = await waitForCanvasIframe(canvasElement)
    const editable = await selectAssetBelowFirstLine(canvasElement, iframeEl)
    pressArrowDownInIframe(editable)

    const caption = editable.querySelector('figcaption')!
    const selection = caption.ownerDocument.getSelection()!
    expect(selection.anchorNode).toBe(caption)
    expect(selection.anchorOffset).toBe(caption.childNodes.length)
    stopEditing(iframeEl)
  },
})

/** With its caption off, ArrowDown on a selected asset moves on to the next line. */
export const ArrowDownSkipsHiddenCaption = meta.story({
  render: () => (
    <StoryWrapper setup={captionOffSetup} iframeId="slash-canvas-h" />
  ),
  play: async ({ canvasElement }) => {
    const iframeEl = await waitForCanvasIframe(canvasElement)
    const editable = await selectAssetBelowFirstLine(canvasElement, iframeEl)
    pressArrowDownInIframe(editable)

    expect(
      iframeEl.contentDocument!.getSelection()?.anchorNode?.textContent,
    ).toBe('Omega')
    stopEditing(iframeEl)
  },
})
