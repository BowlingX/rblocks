'use client'

import type { ReactNode } from 'react'

import { expect, waitFor } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  type ComponentRegistry,
  type SchemaRegistry,
  createPageDocument,
} from '#cms'
import { type PropsOf, defineComponent, field } from '#schema'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'

import { findVisibleBubbleToolbar } from '../__fixtures__/popover-test-helpers.js'
import { getActiveEditorStore } from '../editor-store-context.js'
import {
  selectRangeInIframe,
  waitForCanvasIframe,
} from './__fixtures__/canvas-play.js'
import { CanvasRichtextStoryShell } from './__fixtures__/canvas-story-shell.js'
import { getActiveRichTextEditingStore } from './richtext-store-context.js'

const richTextBlockSchema = defineComponent({
  type: 'richTextBlock',
  props: field.object({
    content: field.richtext({ label: 'Content' }),
  }),
})

const blockStyle = {
  padding: '16px',
  border: '1px solid #e5e7eb',
  borderRadius: '8px',
  background: '#fff',
  minHeight: '60px',
} as const

function RichTextBlock({ content }: PropsOf<typeof richTextBlockSchema>) {
  return <div style={blockStyle}>{content as ReactNode}</div>
}

const schemaRegistry = {
  richTextBlock: richTextBlockSchema,
} satisfies SchemaRegistry
const storyRegistry: ComponentRegistry<typeof schemaRegistry> = {
  richTextBlock: { schema: richTextBlockSchema, component: RichTextBlock },
}

function createTestDocument() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: schemaRegistry })
  const nodeId = doc.addNode('root', 'richTextBlock', {
    content: pm.doc(pm.p('Lorem ipsum dolor sit amet')),
  })
  return { doc, nodeId }
}

const IFRAME_ID = 'rt-canvas-test'
const setup = createTestDocument()
const storyUndoManager = new Y.UndoManager(new Y.Doc().getMap('undo'))

function Harness() {
  return (
    <CanvasRichtextStoryShell
      doc={setup.doc}
      registry={storyRegistry}
      undoManager={storyUndoManager}
      iframeId={IFRAME_ID}
    />
  )
}

const meta = preview.meta({
  title: 'Editor/RichText/CanvasTransform',
  component: Harness,
  parameters: { layout: 'fullscreen' },
})

function visibleToolbar() {
  const toolbar = findVisibleBubbleToolbar(document)
  if (!toolbar) throw new Error('bubble menu not visible')
  return toolbar
}

/**
 * Boots the canvas and iframe, activates richtext editing, selects the
 * field's text inside the iframe and waits until the bubble menu shows.
 */
async function setupActiveBubbleMenu(canvasElement: HTMLElement) {
  const iframeEl = await waitForCanvasIframe(canvasElement)
  await waitFor(
    () => {
      const text = iframeEl.contentDocument?.body?.textContent ?? ''
      if (!/lorem ipsum/iu.test(text)) throw new Error('content not rendered')
    },
    { timeout: 5000 },
  )

  const fragment = setup.doc.getRichTextFragment(setup.nodeId, 'content')
  if (!fragment) throw new Error('fragment missing')
  getActiveRichTextEditingStore().getState().startEditing({
    iframeId: IFRAME_ID,
    nodeId: setup.nodeId,
    fieldPath: 'content',
    fragment,
  })

  const paragraph = await waitFor(
    () => {
      const el = iframeEl.contentDocument?.querySelector<HTMLElement>(
        '[contenteditable="true"] p',
      )
      if (!el?.firstChild) throw new Error('editor not editable yet')
      return el
    },
    { timeout: 5000 },
  )
  paragraph.closest<HTMLElement>('[contenteditable="true"]')?.focus()
  const text = paragraph.firstChild!
  selectRangeInIframe(text, 0, text.textContent?.length ?? 0)

  const toolbar = await waitFor(visibleToolbar, { timeout: 5000 })
  return { iframeEl, menu: toolbar.parentElement! }
}

/**
 * Verifies the bubble menu reacts correctly to a real canvas zoom: the
 * gesture flips `isCanvasTransforming` (start), the menu visually hides;
 * after the canvas's debounced transform-end fires, the menu is visible
 * again at the post-zoom position.
 */
export const ReappearsAfterCanvasWheelZoom = meta.story({
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const { iframeEl, menu } = await setupActiveBubbleMenu(canvasElement)
    const initialLeft = menu.style.left
    const initialTop = menu.style.top

    // Real wheel-zoom: dispatch a WheelEvent on the iframe doc, which is
    // exactly the listener the canvas's gesture-forwarder attached when
    // editing started. Storybook's userEvent doesn't expose `wheel` here,
    // so this is the closest equivalent to a native gesture.
    const iframeDoc = iframeEl.contentDocument!
    const Wheel = iframeDoc.defaultView?.WheelEvent ?? WheelEvent
    iframeDoc.body.dispatchEvent(
      new Wheel('wheel', {
        bubbles: true,
        cancelable: true,
        deltaY: 50,
        ctrlKey: true,
        clientX: 100,
        clientY: 100,
      }),
    )

    await waitFor(
      () => {
        if (!getActiveEditorStore().getState().isCanvasTransforming) {
          throw new Error('canvas should be transforming after wheel zoom')
        }
      },
      { timeout: 1000 },
    )

    await expect(findVisibleBubbleToolbar(document)).toBeNull()

    // Wait for the canvas's debounced transform-end (~150ms) to fire.
    await waitFor(
      () => {
        if (getActiveEditorStore().getState().isCanvasTransforming) {
          throw new Error('still transforming')
        }
      },
      { timeout: 2000 },
    )

    const after = (await waitFor(visibleToolbar, { timeout: 2000 }))
      .parentElement!
    const positionChanged =
      after.style.left !== initialLeft || after.style.top !== initialTop
    await expect(positionChanged).toBe(true)
  },
})
