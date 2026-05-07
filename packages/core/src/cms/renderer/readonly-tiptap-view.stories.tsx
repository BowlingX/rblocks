'use client'

import type { ReactNode } from 'react'

import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, waitFor } from 'storybook/test'
import * as Y from 'yjs'

import { PageRenderer, createPageDocument } from '#cms'
import {
  EditorEventLayer,
  EditorIframe,
  EditorVisualOverlay,
  RichTextEditorOverlay,
  UndoManagerProvider,
  useEditorStore,
  useRichTextEditingStore,
} from '#editor'
import { EditorCanvas, EditorCanvasProvider } from '#editor/canvas'
import { defineComponent, field } from '#schema'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'

const richTextBlockSchema = defineComponent({
  type: 'richTextBlock',
  props: field.object({
    content: field.richtext({ label: 'Content' }),
  }),
})

function RichTextBlock({ content }: { content: ReactNode }) {
  return (
    <div
      style={{
        padding: '16px',
        border: '1px solid #e5e7eb',
        borderRadius: '8px',
        background: '#fff',
        minHeight: '60px',
      }}
    >
      {content}
    </div>
  )
}

const storyRegistry = {
  richTextBlock: { schema: richTextBlockSchema, component: RichTextBlock },
} as const

interface HarnessHandle {
  doc: ReturnType<typeof createTestDocument>['doc']
  iframeId: string
  nodeId: string
}

function createTestDocument() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({
    ydoc,
    registry: { richTextBlock: richTextBlockSchema },
  })
  const nodeId = doc.addNode('root', 'richTextBlock', {
    content: pm.doc(pm.p('Lorem ipsum dolor sit amet')),
  })
  return { ydoc, doc, nodeId }
}

declare global {
  interface Window {
    __richtextHarness?: HarnessHandle
  }
}

const memoOnceCache = new WeakMap<() => unknown, unknown>()
function useMemoOnce<T>(factory: () => T): T {
  if (!memoOnceCache.has(factory)) {
    memoOnceCache.set(factory, factory())
  }
  return memoOnceCache.get(factory) as T
}

function Harness() {
  const setup = useMemoOnce(createTestDocument)
  const undoManager = useMemoOnce(
    () => new Y.UndoManager(new Y.Doc().getMap('undo')),
  )
  const iframeId = 'rt-canvas-test'

  if (typeof window !== 'undefined') {
    window.__richtextHarness = {
      doc: setup.doc,
      iframeId,
      nodeId: setup.nodeId,
    }
  }

  return (
    <UndoManagerProvider undoManager={undoManager}>
      <EditorCanvasProvider>
        <EditorVisualOverlay />
        <div style={{ width: '100vw', height: '100vh' }}>
          <EditorCanvas>
            <RichTextEditorOverlay />
            <EditorEventLayer doc={setup.doc} />
            <div style={{ padding: 32 }}>
              <EditorIframe id={iframeId} style={{ width: 600 }}>
                <div style={{ padding: 24 }}>
                  <PageRenderer doc={setup.doc} registry={storyRegistry} />
                </div>
              </EditorIframe>
            </div>
          </EditorCanvas>
        </div>
      </EditorCanvasProvider>
    </UndoManagerProvider>
  )
}

const meta: Meta<typeof Harness> = {
  title: 'Editor/RichText/CanvasTransform',
  component: Harness,
  parameters: { layout: 'fullscreen' },
}
export default meta
type Story = StoryObj<typeof Harness>

const TOOLBAR_SELECTOR = '[role="toolbar"][aria-label="Text formatting"]'

function getToolbarMenuEl(): HTMLElement | null {
  const toolbar = document.body.querySelector<HTMLElement>(TOOLBAR_SELECTOR)
  return toolbar?.parentElement ?? null
}

function isToolbarVisible(): boolean {
  const el = getToolbarMenuEl()
  if (!el) return false
  return window.getComputedStyle(el).visibility !== 'hidden'
}

/**
 * Boots the canvas + iframe, activates richtext editing, sets a non-empty
 * selection on the editor (DOM Range — userEvent's pointer events don't
 * cross the iframe boundary reliably), and waits until the bubble menu
 * is visible.
 */
async function setupActiveBubbleMenu(canvasElement: HTMLElement) {
  const harness = window.__richtextHarness
  if (!harness) throw new Error('test harness not registered')

  const iframeEl = canvasElement.querySelector(
    'iframe',
  ) as HTMLIFrameElement | null
  if (!iframeEl) throw new Error('iframe element missing')

  await waitFor(
    () => {
      const text = iframeEl.contentDocument?.body?.textContent ?? ''
      if (!/lorem ipsum/i.test(text)) throw new Error('content not rendered')
    },
    { timeout: 5000 },
  )

  const fragment = harness.doc.getRichTextFragment(harness.nodeId, 'content')
  if (!fragment) throw new Error('fragment missing')

  useRichTextEditingStore.getState().startEditing({
    iframeId: harness.iframeId,
    nodeId: harness.nodeId,
    fieldPath: 'content',
    fragment,
  })

  const ce = await waitFor(
    () => {
      const el = iframeEl.contentDocument?.querySelector(
        '[contenteditable="true"]',
      ) as HTMLElement | null
      if (!el) throw new Error('editor not editable yet')
      return el
    },
    { timeout: 5000 },
  )

  const range = ce.ownerDocument.createRange()
  range.selectNodeContents(ce)
  const sel = ce.ownerDocument.getSelection()
  sel?.removeAllRanges()
  sel?.addRange(range)
  ce.focus()
  ce.ownerDocument.dispatchEvent(new Event('selectionchange'))

  await waitFor(
    () => {
      if (!isToolbarVisible()) throw new Error('bubble menu not visible')
    },
    { timeout: 5000 },
  )

  return { iframeEl }
}

/**
 * Verifies the bubble menu reacts correctly to a real canvas zoom: the
 * gesture flips `isCanvasTransforming` (start), the menu visually hides;
 * after the canvas's debounced transform-end fires, the menu is visible
 * again at the post-zoom position.
 */
export const ReappearsAfterCanvasWheelZoom: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const { iframeEl } = await setupActiveBubbleMenu(canvasElement)

    const initial = getToolbarMenuEl()!
    const initialLeft = initial.style.left
    const initialTop = initial.style.top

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
        if (!useEditorStore.getState().isCanvasTransforming) {
          throw new Error('canvas should be transforming after wheel zoom')
        }
      },
      { timeout: 1000 },
    )

    await expect(isToolbarVisible()).toBe(false)

    // Wait for the canvas's debounced transform-end (~150ms) to fire.
    await waitFor(
      () => {
        if (useEditorStore.getState().isCanvasTransforming) {
          throw new Error('still transforming')
        }
      },
      { timeout: 2000 },
    )

    await waitFor(
      () => {
        if (!isToolbarVisible()) throw new Error('bubble menu should reappear')
      },
      { timeout: 2000 },
    )

    const after = getToolbarMenuEl()!
    const positionChanged =
      after.style.left !== initialLeft || after.style.top !== initialTop
    await expect(positionChanged).toBe(true)
  },
}
