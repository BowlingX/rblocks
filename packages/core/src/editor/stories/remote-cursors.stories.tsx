'use client'

import { useEffect, useMemo, useState } from 'react'

import type { HocuspocusProvider } from '@hocuspocus/provider'

import { HocuspocusRoomContext } from '@hocuspocus/provider-react'
import { expect, fireEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  createPageDocument,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { Editor } from '#editor'
import { getRenderedScale } from '#ui/canvas'

import { getNodeScreenPosition } from '../utils.js'
import { awaitCanvasReady } from './dnd-test-utils.js'
import { storyComponentRegistry, storyRegistry } from './dnd.story-fixtures.js'

type StubState = Record<string, unknown>

function createAwarenessStub(clientID: number) {
  const states = new Map<number, StubState>([[clientID, {}]])
  const handlers = new Set<() => void>()
  const emit = () => {
    for (const handler of handlers) handler()
  }
  return {
    clientID,
    getLocalState: () => states.get(clientID) ?? null,
    setLocalState: (state: StubState) => {
      states.set(clientID, state)
      emit()
    },
    setLocalStateField: (field: string, value: unknown) => {
      const local = states.get(clientID) ?? {}
      states.set(clientID, { ...local, [field]: value })
      emit()
    },
    getStates: () => states,
    setRemoteState: (clientId: number, state: StubState | null) => {
      if (state) states.set(clientId, state)
      else states.delete(clientId)
      emit()
    },
    on: (_event: 'change', handler: () => void) => {
      handlers.add(handler)
    },
    off: (_event: 'change', handler: () => void) => {
      handlers.delete(handler)
    },
  }
}

type AwarenessStub = ReturnType<typeof createAwarenessStub>

let activeAwareness: AwarenessStub | null = null

function getActiveAwareness() {
  if (!activeAwareness) throw new Error('Awareness stub not mounted')
  return activeAwareness
}

function CollabEditorStory({ doc }: { doc: PageDocument<SchemaRegistry> }) {
  const [awareness] = useState(() => createAwarenessStub(1))
  const context = useMemo(
    () => ({ provider: { awareness } as unknown as HocuspocusProvider }),
    [awareness],
  )
  useEffect(() => {
    activeAwareness = awareness
    return () => {
      if (activeAwareness === awareness) activeAwareness = null
    }
  }, [awareness])
  return (
    <HocuspocusRoomContext.Provider value={context}>
      <Editor registry={storyComponentRegistry} doc={doc} />
    </HocuspocusRoomContext.Provider>
  )
}

function createCursorDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })
  const bannerId = doc.addNode('root', 'banner', { text: 'Banner' })
  doc.setNodeName(bannerId, 'Banner')
  return doc
}

const meta = preview.meta({
  title: 'Editor/Remote Cursors',
  parameters: { layout: 'fullscreen' },
  render: ({ doc }) => <CollabEditorStory doc={doc} />,
})

const publisherDoc = createCursorDoc()

/**
 * Moving the pointer over the canvas publishes zoom/pan-invariant
 * content-space coordinates into the `pointer` awareness field; leaving the
 * canvas publishes null.
 */
export const PublishesPointerAwareness = meta.story({
  args: { doc: publisherDoc },
  play: async ({ canvasElement }) => {
    const [bannerId] = publisherDoc.getChildren('root')
    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      bannerId!,
    )

    const target = getNodeScreenPosition(canvasContent, iframe, bannerId!)!
    await fireEvent.pointerMove(canvasContent, {
      clientX: target.x,
      clientY: target.y,
    })

    const rect = canvasContent.getBoundingClientRect()
    const scale = getRenderedScale(canvasContent)
    await waitFor(() => {
      const pointer = getActiveAwareness().getLocalState()?.['pointer'] as {
        x: number
        y: number
        doc: string
      } | null
      expect(pointer).toBeTruthy()
      expect(pointer!.doc).toBe('root')
      expect(pointer!.x).toBeCloseTo((target.x - rect.left) / scale, 0)
      expect(pointer!.y).toBeCloseTo((target.y - rect.top) / scale, 0)
    })

    await fireEvent.pointerMove(document.body, { clientX: 2, clientY: 2 })
    await waitFor(() => {
      expect(getActiveAwareness().getLocalState()?.['pointer']).toBeNull()
    })
  },
})

const rendererDoc = createCursorDoc()

/**
 * A remote pointer renders as a colored cursor with a name chip. Its screen
 * position tracks the canvas zoom while the chip keeps a constant on-screen
 * size (counter-scaled glyph).
 */
export const TracksZoomWithConstantSize = meta.story({
  args: { doc: rendererDoc },
  play: async ({ canvasElement }) => {
    const [bannerId] = rendererDoc.getChildren('root')
    const { canvasContent } = await awaitCanvasReady(canvasElement, bannerId!)
    const canvas = within(canvasElement)

    getActiveAwareness().setRemoteState(99, {
      user: { name: 'Remote User', color: '#123456' },
      pointer: { x: 100, y: 50, doc: 'root' },
    })

    const chip = await waitFor(() => canvas.getByText('Remote User'))
    const cursor = chip.parentElement!.parentElement!

    const initialScale = getRenderedScale(canvasContent)
    const initialChipHeight = chip.getBoundingClientRect().height

    await waitFor(() => {
      const rect = canvasContent.getBoundingClientRect()
      expect(cursor.getBoundingClientRect().left).toBeCloseTo(
        rect.left + 100 * initialScale,
        0,
      )
      expect(cursor.getBoundingClientRect().top).toBeCloseTo(
        rect.top + 50 * initialScale,
        0,
      )
    })

    const root = canvas.getByTestId('infinite-canvas-root')
    const rootRect = root.getBoundingClientRect()
    await fireEvent.wheel(root, {
      ctrlKey: true,
      deltaY: -300,
      clientX: rootRect.width / 2,
      clientY: rootRect.height / 2,
    })

    await waitFor(() => {
      const scale = getRenderedScale(canvasContent)
      expect(scale).toBeGreaterThan(initialScale * 1.05)
      const rect = canvasContent.getBoundingClientRect()
      const cursorRect = cursor.getBoundingClientRect()
      expect(cursorRect.left).toBeCloseTo(rect.left + 100 * scale, 0)
      expect(cursorRect.top).toBeCloseTo(rect.top + 50 * scale, 0)
      expect(chip.getBoundingClientRect().height).toBeCloseTo(
        initialChipHeight,
        0,
      )
    })

    getActiveAwareness().setRemoteState(99, null)
    await waitFor(() => {
      expect(canvas.queryByText('Remote User')).toBeNull()
    })
  },
})
