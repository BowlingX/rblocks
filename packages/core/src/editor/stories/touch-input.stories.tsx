'use client'

import { expect, waitFor, within } from 'storybook/test'

import type { Point } from '#ui/__fixtures__/drag-events.js'

import preview from '#.storybook/preview'
import { Editor } from '#editor'
import { createPointerEvent } from '#ui/__fixtures__/pointer-events.js'

import { getActiveEditorStore } from '../editor-store-context.js'
import { getNodeScreenPosition } from '../utils.js'
import { awaitCanvasReady, getCanvasBackgroundPoint } from './dnd-test-utils.js'
import { createTextDoc, textComponents } from './text-nodes.story-fixtures.js'

const LONG_PRESS_HOLD_MS = 550

function dispatchTouch(
  target: Element,
  type: 'touchstart' | 'touchend',
  { x, y }: Point,
) {
  const touch = new Touch({ identifier: 1, target, clientX: x, clientY: y })
  target.dispatchEvent(
    new TouchEvent(type, {
      bubbles: true,
      cancelable: true,
      touches: type === 'touchstart' ? [touch] : [],
      changedTouches: [touch],
    }),
  )
}

async function longPress(target: Element, point: Point) {
  dispatchTouch(target, 'touchstart', point)
  await new Promise((resolve) => setTimeout(resolve, LONG_PRESS_HOLD_MS))
  dispatchTouch(target, 'touchend', point)
}

async function nodeOnCanvas(canvasElement: HTMLElement, nodeId: string) {
  const { iframe, canvasContent } = await awaitCanvasReady(
    canvasElement,
    nodeId,
  )
  await waitFor(() => {
    expect(getActiveEditorStore().getState().isCanvasTransforming).toBe(false)
  })
  const point = getNodeScreenPosition(canvasContent, iframe, nodeId)!
  const layer = canvasElement.ownerDocument.elementFromPoint(point.x, point.y)!
  return { iframe, point, layer }
}

const meta = preview.meta({
  title: 'Editor/Touch Input',
  parameters: { layout: 'fullscreen' },
  render: ({ doc }: { doc: ReturnType<typeof createTextDoc> }) => (
    <Editor registry={textComponents} doc={doc} />
  ),
})

/**
 * Regression: a tap must not hover. The hover reveals hover-only content such
 * as outline row actions mid-tap, and iOS then drops the tap's click.
 */
export const TouchDoesNotHover = meta.story({
  args: { doc: createTextDoc() },
  play: async ({ canvasElement, args }) => {
    const nodeId = args.doc.getChildren('root')[0]!
    const { point, layer } = await nodeOnCanvas(canvasElement, nodeId)

    layer.dispatchEvent(
      createPointerEvent('pointerdown', point.x, point.y, 'touch'),
    )
    expect(getActiveEditorStore().getState().hoveredNodeId).toBeNull()

    layer.dispatchEvent(createPointerEvent('pointerdown', point.x, point.y))
    expect(getActiveEditorStore().getState().hoveredNodeId).toBe(nodeId)
  },
})

/** A touch long-press on a node is left to dragging; off nodes it opens the canvas menu. */
export const TouchLongPressMenuOffNodes = meta.story({
  args: { doc: createTextDoc() },
  play: async ({ canvasElement, args }) => {
    const nodeId = args.doc.getChildren('root')[0]!
    const { iframe, point, layer } = await nodeOnCanvas(canvasElement, nodeId)
    const page = within(canvasElement.ownerDocument.body)

    await longPress(layer, point)
    expect(page.queryByRole('menu')).toBeNull()

    const background = getCanvasBackgroundPoint(iframe)
    dispatchTouch(layer, 'touchstart', background)
    await waitFor(() => expect(page.getByRole('menu')).toBeVisible())
    dispatchTouch(layer, 'touchend', background)
  },
})
