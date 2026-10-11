'use client'

import { detectPlatform } from '@tanstack/react-hotkeys'
import { expect, waitFor, within } from 'storybook/test'

import type { ComponentRegistry } from '#cms'

import preview from '#.storybook/preview'
import { Editor } from '#editor'
import { Toast, Toaster } from '#ui/toast'

import { getActiveEditorCanvasStore } from '../canvas/active-editor-canvas-store.js'
import {
  NODE_CLIPBOARD_CHANNEL,
  useNodeClipboardStore,
} from '../clipboard/node-clipboard-store.js'
import { getActiveEditorStore } from '../editor-store-context.js'
import { selectionFor } from '../selection.js'
import { selectNodeOnCanvas } from './dnd-test-utils.js'
import {
  createTextDoc,
  textComponents,
  type textRegistry,
  textSchema,
} from './text-nodes.story-fixtures.js'

function Panel({ content }: { content: string }) {
  return <div style={{ height: 1000, padding: 16, margin: 8 }}>{content}</div>
}

const panelComponents: ComponentRegistry<typeof textRegistry> = {
  text: { schema: textSchema, component: Panel },
}

let doc = createTextDoc()
let components = textComponents

const selected = () => getActiveEditorStore().getState().selectedNodeId
const contentOf = (id: string) =>
  (doc.getNodeProps(id) as { content: string } | null)?.content
const mod = detectPlatform() === 'mac' ? 'Meta' : 'Control'

const meta = preview.meta({
  title: 'Editor/Node Keyboard',
  parameters: { layout: 'fullscreen' },
  beforeEach: () => {
    doc = createTextDoc()
    components = textComponents
    useNodeClipboardStore.getState().clear()
  },
  render: () => <Editor registry={components} doc={doc} />,
})

/** Delete, arrow keys, Alt+arrow moves, Escape and copy and paste act on the node selected on the canvas. */
export const SelectedNodeKeys = meta.story({
  play: async ({ canvasElement, userEvent }) => {
    const [first, second, third] = doc.getChildren('root')
    await selectNodeOnCanvas(canvasElement, first!)

    await userEvent.keyboard('{Delete}')
    await waitFor(() => expect(selected()).toBe(second))
    await expect(doc.getChildren('root')).toEqual([second, third])

    await userEvent.keyboard('{ArrowDown}')
    await waitFor(() => expect(selected()).toBe(third))
    await userEvent.keyboard('{ArrowUp}')
    await waitFor(() => expect(selected()).toBe(second))

    await userEvent.keyboard(`{${mod}>}c{/${mod}}`)
    await userEvent.keyboard(`{${mod}>}v{/${mod}}`)
    await waitFor(() => expect(doc.getChildren('root')).toHaveLength(3))
    const pasted = doc.getChildren('root')[1]!
    await expect(contentOf(pasted)).toBe('Second node')
    await waitFor(() => expect(selected()).toBe(pasted))

    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}')
    await waitFor(() => expect(doc.getChildren('root')[2]).toBe(pasted))
    await userEvent.keyboard('{Alt>}{ArrowUp}{/Alt}')
    await waitFor(() => expect(doc.getChildren('root')[1]).toBe(pasted))
    await expect(selected()).toBe(pasted)

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(selected()).toBeNull())
  },
})

/** Reads `measure` until it returns the same value twice, i.e. once the canvas stopped animating. */
async function settled<T>(measure: () => T) {
  let last: string | undefined
  let value: T | undefined
  await waitFor(
    () => {
      value = measure()
      const key = JSON.stringify(value)
      const stable = key === last
      last = key
      expect(stable).toBe(true)
    },
    { interval: 200, timeout: 4000 },
  )
  return value as T
}

/** Taller than the canvas, so the node's start must be on screen. */
async function expectStartInCanvas(nodeId: string) {
  const rect = (await settled(() => {
    expect(selected()).toBe(nodeId)
    const state = getActiveEditorStore().getState()
    return selectionFor(state, state.selectedIframeId!, nodeId).rect
  }))!
  const bounds = getActiveEditorStore()
    .getState()
    .canvasElement!.getBoundingClientRect()
  await expect(rect.top).toBeGreaterThanOrEqual(bounds.top)
  await expect(rect.top).toBeLessThan(bounds.bottom)
}

/** Arrow keys and Delete pan the newly selected node into view without changing the zoom. */
export const KeysPanWithoutZoom = meta.story({
  beforeEach: () => {
    doc = createTextDoc(Array.from({ length: 10 }, (_, i) => `Panel ${i}`))
    components = panelComponents
  },
  play: async ({ canvasElement, userEvent }) => {
    const nodes = doc.getChildren('root')
    const canvasStore = await waitFor(() => getActiveEditorCanvasStore()!.store)
    const zoom = await settled(() => canvasStore.getState().zoom)
    await selectNodeOnCanvas(canvasElement, nodes[0]!)

    await userEvent.keyboard('{ArrowDown}'.repeat(2))
    await expectStartInCanvas(nodes[2]!)

    await userEvent.keyboard('{Delete}')
    await expectStartInCanvas(nodes[3]!)
    await expect(canvasStore.getState().zoom).toBe(zoom)
  },
})

/** Copies and clears from another tab reach this tab's clipboard toast, and a newly opened tab gets the current entry. */
export const ClipboardAcrossTabs = meta.story({
  render: () => (
    <Toast.Provider>
      <Editor registry={components} doc={doc} />
      <Toaster />
    </Toast.Provider>
  ),
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    await within(canvasElement).findByTestId('canvas-iframe')
    const otherTab = new BroadcastChannel(NODE_CLIPBOARD_CHANNEL)
    const received: unknown[] = []
    otherTab.addEventListener('message', ({ data }) => received.push(data))
    const send = (message: object) =>
      // oxlint-disable-next-line unicorn/require-post-message-target-origin -- BroadcastChannel has no target origin
      otherTab.postMessage(message)
    const entry = { label: 'Hero', count: 2, cut: true, snapshot: '' }

    send({ type: 'change', entry, at: Date.now() })
    await expect(await body.findByText('Cut “Hero”')).toBeVisible()

    send({ type: 'request', at: 0 })
    await waitFor(() =>
      expect(received).toContainEqual(expect.objectContaining({ entry })),
    )

    send({ type: 'change', entry: null, at: Date.now() + 1 })
    await waitFor(() => expect(body.queryByText('Cut “Hero”')).toBeNull())
    otherTab.close()
  },
})
