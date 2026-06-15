'use client'

import type React from 'react'

import { expect, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  type ComponentRegistry,
  type SchemaRegistry,
  createPageDocument,
} from '#cms'
import { Editor } from '#editor'
import { defineComponent, field } from '#schema'
import { DRAG_TYPE_CREATE } from '#ui/dnd-constants'

import { useEditorStore } from '../store.js'
import { getNodeScreenPosition } from '../utils.js'
import { getCanvasDropPoint, simulateDrag } from './dnd-test-utils.js'

const bannerSchema = defineComponent({
  type: 'banner',
  displayLabel: 'Banner',
  props: field.object({
    text: field.string({ label: 'Text' }),
  }),
  defaultValues: () => ({ text: 'Banner' }),
})

const cardSchema = defineComponent({
  type: 'card',
  displayLabel: 'Card',
  props: field.object({
    label: field.string({ label: 'Label' }),
  }),
  defaultValues: () => ({ label: 'Card' }),
})

const sectionSchema = defineComponent({
  type: 'section',
  displayLabel: 'Section',
  props: field.object({
    title: field.string({ label: 'Title' }),
  }),
  defaultValues: () => ({ title: 'Section' }),
  slots: {
    content: { label: 'Content', allowedTypes: [bannerSchema, cardSchema] },
  },
})

const storyRegistry = {
  banner: bannerSchema,
  card: cardSchema,
  section: sectionSchema,
} satisfies SchemaRegistry

function Banner({ text }: { text: string }) {
  return (
    <div
      style={{
        padding: 16,
        background: '#2563eb',
        color: 'white',
        textAlign: 'center',
      }}
    >
      {text}
    </div>
  )
}

function Card({ label }: { label: string }) {
  return (
    <div
      style={{
        padding: 12,
        background: 'white',
        border: '1px solid #d1d5db',
        borderRadius: 6,
        margin: '4px 0',
      }}
    >
      {label}
    </div>
  )
}

function Section({
  title,
  slots,
}: {
  title: string
  slots: { content: React.ReactNode }
}) {
  return (
    <section style={{ padding: 24, background: '#f3f4f6', margin: '8px 0' }}>
      <h2 style={{ margin: 0 }}>{title}</h2>
      {slots.content}
    </section>
  )
}

const storyComponentRegistry: ComponentRegistry<typeof storyRegistry> = {
  banner: { schema: bannerSchema, component: Banner },
  card: { schema: cardSchema, component: Card },
  section: { schema: sectionSchema, component: Section },
}

function createFlatDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })
  const bannerId = doc.addNode('root', 'banner', { text: 'Banner' })
  const sectionAId = doc.addNode('root', 'section', { title: 'Section A' })
  const sectionBId = doc.addNode('root', 'section', { title: 'Section B' })
  doc.setNodeName(bannerId, 'Banner')
  doc.setNodeName(sectionAId, 'Section A')
  doc.setNodeName(sectionBId, 'Section B')
  return doc
}

function createNestedSymbolDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })
  const sectionId = doc.addNode('root', 'section', { title: 'Wrapper' })
  doc.addNode('root', 'banner', { text: 'After symbol' })

  const { symbolId } = doc.createSymbolFromNode(sectionId)
  const symbolDoc = createPageDocument({
    ydoc: doc.getSymbolDoc(symbolId)!,
    registry: storyRegistry,
  })
  symbolDoc.setName('Wrapper')
  return doc
}

const meta = preview.meta({
  title: 'Editor/Drag and Drop',
  parameters: { layout: 'fullscreen' },
  render: ({ doc }) => <Editor registry={storyComponentRegistry} doc={doc} />,
})

async function awaitCanvasReady(
  canvasElement: HTMLElement,
  expectedNodeId: string,
) {
  const canvas = within(canvasElement)
  const iframe = canvas.getByTestId<HTMLIFrameElement>('canvas-iframe')
  const canvasContent = canvas.getByTestId<HTMLDivElement>(
    'infinite-canvas-content',
  )
  await waitFor(() => {
    const body = iframe.contentDocument?.body
    expect(body).toBeTruthy()
    expect(iframe.clientHeight).toBeGreaterThanOrEqual(body!.scrollHeight)
    const pos = getNodeScreenPosition(canvasContent, iframe, expectedNodeId)
    expect(pos).toBeTruthy()
  })
  return { iframe, canvasContent }
}

/**
 * Regression: dragging a node from the structure tree onto ITSELF in the
 * canvas (drop position "before") must be a no-op. Previously the canvas's
 * self-drop guard only ran for canvas-initiated drags, so tree → canvas
 * self-drops fell through to moveNodeRelativeTo and moved the node to the
 * end of its parent.
 */
export const TreeToCanvasSelfDropIsNoop = meta.story({
  args: { doc: createFlatDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const childrenBefore = doc.getChildren('root')
    const [bannerId] = childrenBefore

    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      bannerId!,
    )

    const treeItem = await within(canvasElement).findByRole('treeitem', {
      name: /^Banner/u,
    })

    const dropPoint = getCanvasDropPoint(
      canvasContent,
      iframe,
      bannerId!,
      'before',
    )!

    await simulateDrag({
      source: treeItem,
      dropTarget: iframe,
      dropPoint,
    })

    await waitFor(() => {
      expect(doc.getChildren('root')).toEqual(childrenBefore)
    })
  },
})

/**
 * Regression: dragging a NEW component (e.g. from the Add Component
 * palette) before/after a NESTED symbol's expanded content used to throw
 * `Target node "<inner>" has no parent` because the drop target resolved
 * to a node living inside the symbol's sub-doc rather than the symbol-ref
 * in the outer doc.
 *
 * The wrapper now passes the outer doc's id to getElementAtPoint, which
 * clamps the symbol boundary to the outer doc's symbol-ref.
 */
export const AddBeforeNestedSymbolTargetsOuterRef = meta.story({
  args: { doc: createNestedSymbolDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const rootChildren = doc.getChildren('root')
    const symbolRefId = rootChildren[0]!

    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      symbolRefId,
    )

    const dropPoint = getCanvasDropPoint(
      canvasContent,
      iframe,
      symbolRefId,
      'before',
    )!

    const errors: unknown[] = []
    const originalConsoleError = console.error
    console.error = (...args: unknown[]) => {
      errors.push(args[0])
    }

    try {
      await simulateDrag({
        dropTarget: iframe,
        dropPoint,
        data: { [DRAG_TYPE_CREATE]: 'banner' },
      })
    } finally {
      console.error = originalConsoleError
    }

    await waitFor(() => {
      const children = doc.getChildren('root')
      expect(children.length).toBe(rootChildren.length + 1)
      expect(children[1]).toBe(symbolRefId)
      const newType = doc.getNodeType(children[0]!)
      expect(newType).toBe('banner')
    })

    const hasNoParentError = errors.some(
      (err) =>
        err instanceof Error &&
        err.message.includes('has no parent') &&
        !err.message.includes(symbolRefId),
    )
    await expect(hasNoParentError).toBe(false)
  },
})

/**
 * Reorder two siblings purely inside the canvas: pick up Section A and drop
 * it after Section B. Verifies the wrapper's canvas-internal move path.
 */
export const ReorderWithinCanvas = meta.story({
  args: { doc: createFlatDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const [bannerId, sectionAId, sectionBId] = doc.getChildren('root')

    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      sectionAId!,
    )

    const startPoint = getNodeScreenPosition(
      canvasContent,
      iframe,
      sectionAId!,
    )!
    const dropPoint = getCanvasDropPoint(
      canvasContent,
      iframe,
      sectionBId!,
      'after',
    )!

    await simulateDrag({
      source: iframe,
      dropTarget: iframe,
      startPoint,
      dropPoint,
    })

    await waitFor(() => {
      expect(doc.getChildren('root')).toEqual([
        bannerId,
        sectionBId,
        sectionAId,
      ])
    })
  },
})

/**
 * Drop a NEW component INSIDE a section's slot. Verifies the slot-resolution
 * branch of the wrapper's drop handler.
 */
export const CreateIntoSectionSlot = meta.story({
  args: { doc: createFlatDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const [, sectionAId] = doc.getChildren('root')

    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      sectionAId!,
    )

    const slotId = `${sectionAId}:content`
    const childrenBefore = doc.getChildren(slotId)
    await expect(childrenBefore).toEqual([])

    const dropPoint = getCanvasDropPoint(
      canvasContent,
      iframe,
      sectionAId!,
      'inside',
    )!

    await simulateDrag({
      dropTarget: iframe,
      dropPoint,
      data: { [DRAG_TYPE_CREATE]: 'card' },
    })

    await waitFor(() => {
      const children = doc.getChildren(slotId)
      expect(children.length).toBe(1)
      expect(doc.getNodeType(children[0]!)).toBe('card')
    })
  },
})

/**
 * Drag an existing node FROM the canvas onto its row in the structure tree
 * to insert it after a different sibling. This is the "canvas → tree"
 * cross-source case from the bug report.
 */
export const CanvasToTreeReorder = meta.story({
  args: { doc: createFlatDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const [bannerId, sectionAId, sectionBId] = doc.getChildren('root')

    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      sectionAId!,
    )

    const sectionBTreeItem = await within(canvasElement).findByRole(
      'treeitem',
      { name: /^Section B/u },
    )
    const treeContainer =
      sectionBTreeItem.closest<HTMLElement>('[role="tree"]')!
    const rect = sectionBTreeItem.getBoundingClientRect()

    const startPoint = getNodeScreenPosition(canvasContent, iframe, bannerId!)!

    await simulateDrag({
      source: iframe,
      dropTarget: treeContainer,
      startPoint,
      dropPoint: {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height * 0.85,
      },
    })

    await waitFor(() => {
      expect(doc.getChildren('root')).toEqual([
        sectionAId,
        sectionBId,
        bannerId,
      ])
    })
  },
})

/**
 * A move that would violate a slot's `allowedTypes` is prevented during
 * drag-over: a Section is not allowed in another Section's `content` slot, so
 * dropping it inside is a no-op — the drop indicator is suppressed and the
 * mutation never runs.
 */
export const MovePreventedIntoDisallowedSlot = meta.story({
  args: { doc: createFlatDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const childrenBefore = doc.getChildren('root')
    const [, sectionAId, sectionBId] = childrenBefore

    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      sectionAId!,
    )

    const startPoint = getNodeScreenPosition(
      canvasContent,
      iframe,
      sectionBId!,
    )!
    const dropPoint = getCanvasDropPoint(
      canvasContent,
      iframe,
      sectionAId!,
      'inside',
    )!

    await simulateDrag({
      source: iframe,
      dropTarget: iframe,
      startPoint,
      dropPoint,
    })

    await waitFor(() => {
      expect(doc.getChildren('root')).toEqual(childrenBefore)
    })
    expect(doc.getChildren(`${sectionAId}:content`)).toEqual([])
  },
})

/**
 * A create that would violate a slot's `allowedTypes` is prevented during
 * drag-over once the palette's dragged type is tracked in the store: dropping
 * a Section into another Section's `content` slot is suppressed, so nothing is
 * added.
 */
export const CreatePreventedIntoDisallowedSlot = meta.story({
  args: { doc: createFlatDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const [, sectionAId] = doc.getChildren('root')
    const slotId = `${sectionAId}:content`

    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      sectionAId!,
    )

    const dropPoint = getCanvasDropPoint(
      canvasContent,
      iframe,
      sectionAId!,
      'inside',
    )!

    useEditorStore.getState().setDraggedComponentType('section')
    try {
      await simulateDrag({
        dropTarget: iframe,
        dropPoint,
        data: { [DRAG_TYPE_CREATE]: 'section' },
      })
    } finally {
      useEditorStore.getState().setDraggedComponentType(null)
    }

    expect(doc.getChildren(slotId)).toEqual([])
  },
})
