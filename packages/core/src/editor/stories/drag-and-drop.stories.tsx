'use client'

import { expect, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import { createPageDocument } from '#cms'
import { Editor } from '#editor'
import { dispatchDragEvent } from '#ui/__fixtures__/drag-events.js'
import { DRAG_TYPE_CREATE } from '#ui/dnd-constants'

import { getActiveEditorStore } from '../editor-store-context.js'
import { EMPTY_ROOT_DROP_SELECTOR } from '../empty-canvas-placeholder.constants.js'
import { getNodeScreenPosition } from '../utils.js'
import {
  awaitCanvasReady,
  expectDropTarget,
  getCanvasBackgroundPoint,
  getCanvasDropPoint,
  simulateDrag,
  waitForAppendedChild,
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

  getActiveEditorStore().getState().setDraggedComponentType('slide')
  try {
    await dispatchDragEvent(iframe, 'dragEnter', dt, dropPoint)
    await dispatchDragEvent(iframe, 'dragOver', dt, dropPoint)

    await waitFor(() => {
      expect(getActiveEditorStore().getState().dropTarget).toMatchObject({
        nodeId: activeSlideId,
        direction: 'horizontal',
      })
    })
  } finally {
    getActiveEditorStore().getState().setDraggedComponentType(null)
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

async function setupFlatScene(context: {
  canvasElement: HTMLElement
  args: { doc?: ReturnType<typeof createFlatDoc> }
}) {
  const doc = context.args.doc!
  const childrenBefore = doc.getChildren('root')
  const [bannerId] = childrenBefore

  const { iframe, canvasContent } = await awaitCanvasReady(
    context.canvasElement,
    bannerId!,
  )

  return { doc, childrenBefore, bannerId: bannerId!, iframe, canvasContent }
}

/**
 * Regression: dragging a node from the structure tree onto itself in the
 * canvas (drop position "before") must be a no-op.
 */
export const TreeToCanvasSelfDropIsNoop = meta.story({
  args: { doc: createFlatDoc() },
  play: async (context) => {
    const { doc, childrenBefore, bannerId, iframe, canvasContent } =
      await setupFlatScene(context)

    const treeItem = await within(context.canvasElement).findByRole(
      'treeitem',
      { name: /^Banner/u },
    )

    const dropPoint = getCanvasDropPoint(
      canvasContent,
      iframe,
      bannerId,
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
 * Regression: dragging a new component before/after a nested symbol's
 * expanded content threw because the drop target resolved inside the
 * symbol's sub-doc instead of the outer symbol-ref.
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
async function startCanvasToTreeDrag(
  canvasElement: HTMLElement,
  sourceId: string,
  targetName: RegExp,
) {
  const { iframe, canvasContent } = await awaitCanvasReady(
    canvasElement,
    sourceId,
  )
  const targetItem = await within(canvasElement).findByRole('treeitem', {
    name: targetName,
  })
  return {
    iframe,
    treeContainer: targetItem.closest<HTMLElement>('[role="tree"]')!,
    targetRect: targetItem.getBoundingClientRect(),
    startPoint: getNodeScreenPosition(canvasContent, iframe, sourceId)!,
  }
}

export const CanvasToTreeReorder = meta.story({
  args: { doc: createFlatDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const [bannerId, sectionAId, sectionBId] = doc.getChildren('root')

    const { iframe, treeContainer, targetRect, startPoint } =
      await startCanvasToTreeDrag(canvasElement, bannerId!, /^Section B/u)

    await simulateDrag({
      source: iframe,
      dropTarget: treeContainer,
      startPoint,
      dropPoint: {
        x: targetRect.left + targetRect.width / 2,
        y: targetRect.top + targetRect.height * 0.85,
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
 * A canvas-started move gets the tree's slot-type checks: a section cannot go
 * inside another section, so the middle zone falls back to "after".
 */
export const CanvasToTreeRespectsSlotTypes = meta.story({
  args: { doc: createFlatDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const [bannerId, sectionAId, sectionBId] = doc.getChildren('root')

    const { iframe, treeContainer, targetRect, startPoint } =
      await startCanvasToTreeDrag(canvasElement, sectionAId!, /^Section B/u)

    await simulateDrag({
      source: iframe,
      dropTarget: treeContainer,
      startPoint,
      dropPoint: {
        x: targetRect.left + targetRect.width / 2,
        y: targetRect.top + targetRect.height / 2,
      },
      afterDragOver: async () => {
        await waitFor(() => {
          expect(treeContainer.querySelector('[data-target]')).toHaveAttribute(
            'data-position',
            'after',
          )
        })
      },
    })

    await waitFor(() => {
      expect(doc.getChildren('root')).toEqual([
        bannerId,
        sectionBId,
        sectionAId,
      ])
      expect(doc.getChildren(`${sectionBId}:content`)).toEqual([])
    })
  },
})

/**
 * A move that would violate a slot's `allowedTypes` escalates to the slot
 * owner's siblings: the inside band collapses to before/after, so dropping a
 * section over another section's middle moves it next to that section.
 */
export const MoveRejectedInSlotEscalatesToSibling = meta.story({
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
      'inside-after',
    )!

    await simulateDrag({
      source: iframe,
      dropTarget: iframe,
      startPoint,
      dropPoint,
      afterDragOver: expectDropTarget({
        nodeId: sectionBId,
        position: 'after',
      }),
    })

    await waitFor(() => {
      expect(doc.getChildren('root')).toEqual([
        bannerId,
        sectionBId,
        sectionAId,
      ])
    })
    expect(doc.getChildren(`${sectionBId}:content`)).toEqual([])
  },
})

/**
 * A create that would violate a slot's `allowedTypes` escalates the same way:
 * the new node lands before the slot owner instead of inside it (or silently
 * at the end of the document).
 */
export const CreateRejectedInSlotEscalatesToSibling = meta.story({
  args: { doc: createFlatDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const childrenBefore = doc.getChildren('root')
    const [bannerId, sectionAId, sectionBId] = childrenBefore
    const slotId = `${sectionAId}:content`

    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      sectionAId!,
    )

    const dropPoint = getCanvasDropPoint(
      canvasContent,
      iframe,
      sectionAId!,
      'inside-before',
    )!

    await simulateDrag({
      dropTarget: iframe,
      dropPoint,
      data: { [DRAG_TYPE_CREATE]: 'section' },
      draggedComponentType: 'section',
      afterDragOver: expectDropTarget({
        nodeId: sectionAId,
        position: 'before',
      }),
    })

    await waitFor(() => {
      const children = doc.getChildren('root')
      expect(children.length).toBe(childrenBefore.length + 1)
      expect(children[0]).toBe(bannerId)
      expect(doc.getNodeType(children[1]!)).toBe('section')
      expect(children.slice(2)).toEqual([sectionAId, sectionBId])
    })
    expect(doc.getChildren(slotId)).toEqual([])
  },
})

/**
 * Regression: slides render as `display: contents` wrappers inside a
 * flex-row track, so sibling wrappers report zero-size rects; measuring
 * through `getElementRect` keeps the drop indicator horizontal.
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

function createSliderWithTrailingBannerDoc() {
  const doc = createSliderDoc([0, 100, 100])
  const bannerId = doc.addNode('root', 'banner', { text: 'After slider' })
  doc.setNodeName(bannerId, 'After slider')
  return doc
}

/**
 * The headline escalation case: slides fully tile the slider and its slot
 * only allows slides, so a rejected create over a slide escalates to the
 * slider itself instead of resolving nothing (or silently appending at the
 * document end).
 */
export const CreateRejectedOverSlideEscalatesToSlider = meta.story({
  args: { doc: createSliderWithTrailingBannerDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const childrenBefore = doc.getChildren('root')
    const [sliderId, trailingId] = childrenBefore
    const [activeSlideId] = doc.getChildren(`${sliderId}:slides`)

    const { iframe, canvasContent } = await awaitCanvasReady(
      canvasElement,
      activeSlideId!,
    )

    const dropPoint = getCanvasDropPoint(
      canvasContent,
      iframe,
      activeSlideId!,
      'inside-before',
    )!

    await simulateDrag({
      dropTarget: iframe,
      dropPoint,
      data: { [DRAG_TYPE_CREATE]: 'banner' },
      draggedComponentType: 'banner',
      afterDragOver: expectDropTarget({ nodeId: sliderId, position: 'before' }),
    })

    await waitFor(() => {
      const children = doc.getChildren('root')
      expect(children.length).toBe(childrenBefore.length + 1)
      expect(doc.getNodeType(children[0]!)).toBe('banner')
      expect(children.slice(1)).toEqual([sliderId, trailingId])
    })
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

    const firstTarget = getActiveEditorStore().getState().dropTarget
    await expect(firstTarget).toBeTruthy()

    await dispatchDragEvent(iframe, 'dragOver', dt, dropPoint)
    await expect(getActiveEditorStore().getState().dropTarget).toBe(firstTarget)

    await dispatchDragEvent(iframe, 'dragEnd', dt, dropPoint)
  },
})

/**
 * A create drag over the canvas background appends after the last root child.
 */
export const CreateOnCanvasBackgroundAppendsAfterLastRoot = meta.story({
  args: { doc: createFlatDoc() },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const childrenBefore = doc.getChildren('root')
    const lastId = childrenBefore.at(-1)!

    const { iframe } = await awaitCanvasReady(canvasElement, lastId)

    await simulateDrag({
      dropTarget: within(canvasElement).getByRole('application'),
      dropPoint: getCanvasBackgroundPoint(iframe),
      data: { [DRAG_TYPE_CREATE]: 'banner' },
      draggedComponentType: 'banner',
      afterDragOver: expectDropTarget({ nodeId: lastId, position: 'after' }),
    })

    const appendedId = await waitForAppendedChild(doc, childrenBefore)
    expect(doc.getNodeType(appendedId)).toBe('banner')
  },
})

/**
 * On an empty document a background drag highlights the placeholder and the
 * drop adds the component to root.
 */
export const CreateOnEmptyCanvasBackgroundAddsToRoot = meta.story({
  args: {
    doc: createPageDocument({ ydoc: new Y.Doc(), registry: storyRegistry }),
  },
  play: async ({ canvasElement, args }) => {
    const { doc } = args
    const { iframe } = await awaitCanvasReady(canvasElement)
    await waitFor(() => {
      expect(
        iframe.contentDocument?.querySelector(EMPTY_ROOT_DROP_SELECTOR),
      ).toBeTruthy()
    })

    await simulateDrag({
      dropTarget: within(canvasElement).getByRole('application'),
      dropPoint: getCanvasBackgroundPoint(iframe),
      data: { [DRAG_TYPE_CREATE]: 'banner' },
      draggedComponentType: 'banner',
      afterDragOver: expectDropTarget({ nodeId: 'root', position: 'inside' }),
    })

    const appendedId = await waitForAppendedChild(doc, [])
    expect(doc.getNodeType(appendedId)).toBe('banner')
  },
})

/**
 * The background fallback is create-only: a move drag stays a no-op.
 */
export const MoveDragOnBackgroundStaysInert = meta.story({
  args: { doc: createFlatDoc() },
  play: async (context) => {
    const { doc, childrenBefore, bannerId, iframe, canvasContent } =
      await setupFlatScene(context)

    await simulateDrag({
      source: iframe,
      dropTarget: within(context.canvasElement).getByRole('application'),
      startPoint: getNodeScreenPosition(canvasContent, iframe, bannerId)!,
      dropPoint: getCanvasBackgroundPoint(iframe),
      afterDragOver: () => {
        expect(getActiveEditorStore().getState().dropTarget).toBeNull()
      },
    })

    expect(doc.getChildren('root')).toEqual(childrenBefore)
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
  await expect(getActiveEditorStore().getState().draggedElement).toBe(null)
}

/**
 * Dragging a container onto a node inside its own slot must be suppressed
 * during drag-over: the slot is unconstrained, so without the descendant
 * guard the drop would reach `moveNodeRelativeTo` and throw.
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
  parameters: { a11y: { test: 'todo' } },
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
