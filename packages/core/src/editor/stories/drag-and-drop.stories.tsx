'use client'

import { expect, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import { createPageDocument } from '#cms'
import { Editor } from '#editor'
import { DRAG_TYPE_CREATE } from '#ui/dnd-constants'

import { useEditorStore } from '../store.js'
import { getNodeScreenPosition } from '../utils.js'
import {
  awaitCanvasReady,
  dispatchDragEvent,
  getCanvasDropPoint,
  simulateDrag,
} from './dnd-test-utils.js'
import { storyComponentRegistry, storyRegistry } from './dnd.story-fixtures.js'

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

function createContainerDoc() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })
  const containerId = doc.addNode('root', 'container', { title: 'Container' })
  const bannerId = doc.addNode(`${containerId}:items`, 'banner', {
    text: 'Inner banner',
  })
  doc.setNodeName(containerId, 'Container')
  doc.setNodeName(bannerId, 'Inner banner')
  return doc
}

function createSliderDoc(parkedOffsets: [number, number, number]) {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })
  const sliderId = doc.addNode('root', 'slider', { title: 'Slider' })
  doc.setNodeName(sliderId, 'Slider')
  for (const [index, parked] of parkedOffsets.entries()) {
    const slideId = doc.addNode(`${sliderId}:slides`, 'slide', {
      label: `Slide ${index + 1}`,
      parked,
    })
    doc.setNodeName(slideId, `Slide ${index + 1}`)
  }
  return doc
}

async function expectHorizontalIndicatorOnActiveSlide(
  canvasElement: HTMLElement,
  doc: ReturnType<typeof createSliderDoc>,
) {
  const [sliderId] = doc.getChildren('root')
  const [activeSlideId] = doc.getChildren(`${sliderId}:slides`)

  const { iframe, canvasContent } = await awaitCanvasReady(
    canvasElement,
    activeSlideId!,
  )

  const dropPoint = getNodeScreenPosition(
    canvasContent,
    iframe,
    activeSlideId!,
  )!

  const dt = new DataTransfer()
  dt.setData(DRAG_TYPE_CREATE, 'slide')

  useEditorStore.getState().setDraggedComponentType('slide')
  try {
    await dispatchDragEvent(iframe, 'dragEnter', dt, dropPoint)
    await dispatchDragEvent(iframe, 'dragOver', dt, dropPoint)

    await waitFor(() => {
      expect(useEditorStore.getState().dropTarget).toMatchObject({
        nodeId: activeSlideId,
        direction: 'horizontal',
      })
    })
  } finally {
    useEditorStore.getState().setDraggedComponentType(null)
  }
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

/**
 * Regression: slides render as `display: contents` wrappers inside a flex-row
 * track (like the embla slider), so sibling wrappers report zero-size rects.
 * Measuring siblings through `getElementRect` keeps the drop indicator
 * horizontal when the inactive slides are parked to the right of the active
 * one (embla-fade's settled state).
 */
export const SliderParkedSlidesGetHorizontalIndicator = meta.story({
  args: { doc: createSliderDoc([0, 100, 100]) },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    await expectHorizontalIndicatorOnActiveSlide(canvasElement, doc)
  },
})

/**
 * When embla-fade stacks every slide on the same spot (mid-crossfade or on a
 * later active slide), sibling geometry is inconclusive; the direction then
 * falls back to the slide track's computed `flex-direction`.
 */
export const SliderStackedSlidesGetHorizontalIndicator = meta.story({
  args: { doc: createSliderDoc([0, -100, -200]) },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    await expectHorizontalIndicatorOnActiveSlide(canvasElement, doc)
  },
})

/**
 * A stationary dragover must not churn the drop-target state: dispatching the
 * same dragOver twice at the same point keeps the store's `dropTarget`
 * reference-stable, so the drop indicator does not re-render.
 */
export const RepeatedDragOverKeepsDropTargetIdentity = meta.story({
  args: { doc: createFlatDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const [bannerId, sectionAId] = doc.getChildren('root')

    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      bannerId!,
    )

    const startPoint = getNodeScreenPosition(canvasContent, iframe, bannerId!)!
    const dropPoint = getCanvasDropPoint(
      canvasContent,
      iframe,
      sectionAId!,
      'before',
    )!

    const dt = new DataTransfer()
    await dispatchDragEvent(iframe, 'dragStart', dt, startPoint)
    await dispatchDragEvent(iframe, 'dragEnter', dt, dropPoint)
    await dispatchDragEvent(iframe, 'dragOver', dt, dropPoint)

    const firstTarget = useEditorStore.getState().dropTarget
    await expect(firstTarget).toBeTruthy()

    await dispatchDragEvent(iframe, 'dragOver', dt, dropPoint)
    await expect(useEditorStore.getState().dropTarget).toBe(firstTarget)

    await dispatchDragEvent(iframe, 'dragEnd', dt, dropPoint)
  },
})

async function setupContainerScene(
  canvasElement: HTMLElement,
  doc: ReturnType<typeof createContainerDoc>,
) {
  const rootBefore = doc.getChildren('root')
  const [containerId] = rootBefore
  const slotId = `${containerId}:items`
  const slotBefore = doc.getChildren(slotId)
  const [bannerId] = slotBefore

  const { iframe, canvasContent } = await awaitCanvasReady(
    canvasElement,
    containerId!,
  )

  const dropPoint = getCanvasDropPoint(
    canvasContent,
    iframe,
    bannerId!,
    'before',
  )!

  return {
    doc,
    rootBefore,
    slotBefore,
    slotId,
    containerId,
    iframe,
    canvasContent,
    dropPoint,
  }
}

async function expectDescendantDropSuppressed(
  scene: Awaited<ReturnType<typeof setupContainerScene>>,
  source: Element,
  startPoint?: NonNullable<ReturnType<typeof getCanvasDropPoint>>,
) {
  const { doc, iframe, dropPoint } = scene

  const errors: unknown[] = []
  const originalConsoleError = console.error
  console.error = (...args: unknown[]) => {
    errors.push(args[0])
  }

  try {
    await simulateDrag({
      source,
      dropTarget: iframe,
      startPoint,
      dropPoint,
    })
  } finally {
    console.error = originalConsoleError
  }

  await waitFor(() => {
    expect(doc.getChildren('root')).toEqual(scene.rootBefore)
    expect(doc.getChildren(scene.slotId)).toEqual(scene.slotBefore)
  })

  const hasInvariantError = errors.some(
    (err) => typeof err === 'string' && err.includes('invariant'),
  )
  await expect(hasInvariantError).toBe(false)
  await expect(useEditorStore.getState().draggedElement).toBe(null)
}

/**
 * Dragging a container onto a node inside its own slot must be suppressed
 * during drag-over: the drop indicator never appears, the mutation never runs,
 * and no invariant error is logged. The slot is unconstrained, so without the
 * descendant guard the drop would reach `moveNodeRelativeTo` and throw.
 */
export const MoveIntoOwnDescendantPrevented = meta.story({
  args: { doc: createContainerDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const scene = await setupContainerScene(canvasElement, doc)

    const startPoint = getCanvasDropPoint(
      scene.canvasContent,
      scene.iframe,
      scene.containerId!,
      'before',
    )!

    await expectDescendantDropSuppressed(scene, scene.iframe, startPoint)
  },
})

/**
 * Same descendant-drop suppression when the drag starts from the structure
 * tree: no canvas element is in hand at dragstart, so the wrapper lazily
 * resolves and caches the dragged element on the first canvas dragover.
 */
export const TreeMoveIntoOwnDescendantPrevented = meta.story({
  args: { doc: createContainerDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const scene = await setupContainerScene(canvasElement, doc)

    const treeItem = await within(canvasElement).findByRole('treeitem', {
      name: /^Container/u,
    })

    await expectDescendantDropSuppressed(scene, treeItem)
  },
})
