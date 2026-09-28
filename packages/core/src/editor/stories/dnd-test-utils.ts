import { expect, fireEvent, waitFor, within } from 'storybook/test'

import type { PageDocument, SchemaRegistry } from '#cms'

import { type Point, dispatchDragEvent } from '#ui/__fixtures__/drag-events.js'
import { getRenderedScale } from '#ui/canvas'

import type { DropTarget } from '../store.js'

import { getActiveEditorStore } from '../editor-store-context.js'
import {
  DROP_EDGE_RATIO,
  getElementRect,
  getNodeScreenPosition,
} from '../utils.js'

export async function awaitCanvasReady(
  canvasElement: HTMLElement,
  expectedNodeId?: string,
) {
  const canvas = within(canvasElement)
  const iframe = await canvas.findByTestId<HTMLIFrameElement>('canvas-iframe')
  const canvasContent = canvas.getByTestId<HTMLDivElement>(
    'infinite-canvas-content',
  )
  await waitFor(() => {
    const body = iframe.contentDocument?.body
    expect(body).toBeTruthy()
    expect(iframe.clientHeight).toBeGreaterThanOrEqual(body!.scrollHeight)
    if (!expectedNodeId) return
    const pos = getNodeScreenPosition(canvasContent, iframe, expectedNodeId)
    expect(pos).toBeTruthy()
  })
  return { iframe, canvasContent }
}

/** Clicks `nodeId` on the canvas until the editor selects it. */
export async function selectNodeOnCanvas(
  canvasElement: HTMLElement,
  nodeId: string,
) {
  const { iframe, canvasContent } = await awaitCanvasReady(
    canvasElement,
    nodeId,
  )
  await waitFor(() => {
    const pos = getNodeScreenPosition(canvasContent, iframe, nodeId)
    expect(pos).toBeTruthy()
    const target =
      canvasElement.ownerDocument.elementFromPoint(pos!.x, pos!.y) ?? window
    fireEvent.click(target, { clientX: pos!.x, clientY: pos!.y })
    expect(getActiveEditorStore().getState().selectedNodeId).toBe(nodeId)
  })
}

export async function waitForAppendedChild(
  doc: PageDocument<SchemaRegistry>,
  childrenBefore: string[],
) {
  let appendedId = ''
  await waitFor(() => {
    const children = doc.getChildren('root')
    expect(children.length).toBe(childrenBefore.length + 1)
    expect(children.slice(0, -1)).toEqual(childrenBefore)
    appendedId = children.at(-1)!
  })
  return appendedId
}

export type DropZone =
  | 'before'
  | 'after'
  | 'inside'
  | 'inside-before'
  | 'inside-after'

const INSIDE_ZONE_OFFSET = (0.5 - DROP_EDGE_RATIO) / 2

const DROP_ZONE_OFFSETS: Record<DropZone, number> = {
  before: -0.4,
  after: 0.4,
  inside: 0,
  'inside-before': -INSIDE_ZONE_OFFSET,
  'inside-after': INSIDE_ZONE_OFFSET,
}

export function expectDropTarget(target: Partial<DropTarget>) {
  return () =>
    waitFor(() => {
      expect(getActiveEditorStore().getState().dropTarget).toMatchObject(target)
    })
}

export function getCanvasDropPoint(
  canvasContent: HTMLElement,
  iframe: HTMLIFrameElement,
  nodeId: string,
  zone: DropZone,
) {
  const center = getNodeScreenPosition(canvasContent, iframe, nodeId)
  if (!center) return null

  const node = iframe.contentDocument?.querySelector<HTMLElement>(
    `[data-node-id="${nodeId}"]`,
  )
  if (!node) return null

  const scale = getRenderedScale(canvasContent)
  const heightOnScreen = getElementRect(node).height * scale

  return { x: center.x, y: center.y + heightOnScreen * DROP_ZONE_OFFSETS[zone] }
}

export function getCanvasBackgroundPoint(iframe: HTMLIFrameElement) {
  const rect = iframe.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top - 40 }
}

function makeDataTransfer(data: Record<string, string> = {}) {
  const dt = new DataTransfer()
  for (const [key, value] of Object.entries(data)) dt.setData(key, value)
  return dt
}

/**
 * Dispatches a full HTML5 drag sequence (dragstart → dragenter → dragover →
 * drop → dragend). Reuses one `DataTransfer` so data set during dragstart
 * survives into drop, matching real browser behavior. Pass no `source` to
 * skip dragstart/dragend (for drags whose source is outside the system
 * under test, e.g. a palette element).
 */
interface SimulateDragArgs {
  source?: Element
  dropTarget: Element
  dropPoint: Point
  startPoint?: Point
  /** Pre-populate the shared `dataTransfer` (e.g. for create drags). */
  data?: Record<string, string>
  draggedComponentType?: string
  afterDragOver?: () => Promise<void> | void
}

async function dispatchDragOver(args: SimulateDragArgs, dt: DataTransfer) {
  if (args.source) {
    const start = args.startPoint ?? args.dropPoint
    await dispatchDragEvent(args.source, 'dragStart', dt, start)
  }
  await dispatchDragEvent(args.dropTarget, 'dragEnter', dt, args.dropPoint)
  await dispatchDragEvent(args.dropTarget, 'dragOver', dt, args.dropPoint)
}

async function dispatchDrop(args: SimulateDragArgs, dt: DataTransfer) {
  await dispatchDragEvent(args.dropTarget, 'drop', dt, args.dropPoint)
  if (args.source)
    await dispatchDragEvent(args.source, 'dragEnd', dt, args.dropPoint)
}

async function dispatchDragSequence(args: SimulateDragArgs, dt: DataTransfer) {
  await dispatchDragOver(args, dt)
  await args.afterDragOver?.()
  await dispatchDrop(args, dt)
}

export async function simulateDrag(args: SimulateDragArgs) {
  const dt = makeDataTransfer(args.data)
  if (!args.draggedComponentType) {
    return dispatchDragSequence(args, dt)
  }

  const { setDraggedComponentType } = getActiveEditorStore().getState()
  setDraggedComponentType(args.draggedComponentType)
  try {
    await dispatchDragSequence(args, dt)
  } finally {
    setDraggedComponentType(null)
  }
}
