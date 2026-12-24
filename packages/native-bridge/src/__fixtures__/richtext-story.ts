import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { mountedEditor } from '@rblocks/core/internal/cms/__tests__/rich-block-document.js'
import { expect, waitFor } from 'storybook/test'
import * as Y from 'yjs'

import type { Point, RichtextField } from '#protocol'

import type { NativePeer } from './native-peer.js'

import { firstText } from './demo-document.js'

function frameElement(canvasElement: HTMLElement, frameId: string) {
  const iframe = canvasElement.querySelector<HTMLIFrameElement>(
    `[data-frame-id="${frameId}"] iframe`,
  )
  if (!iframe) throw new Error(`No frame ${frameId}`)
  return iframe
}

function frameDocument(canvasElement: HTMLElement, frameId: string) {
  const content = frameElement(canvasElement, frameId).contentDocument
  if (!content) throw new Error(`Frame ${frameId} has no document`)
  return content
}

/** The richtext field element of a frame's document. */
export function fieldElement(
  canvasElement: HTMLElement,
  frameId: string,
  fieldPath: string,
) {
  const field = frameDocument(canvasElement, frameId).querySelector(
    `[data-richtext-field="${fieldPath}"]`,
  )
  if (!field) throw new Error(`No field ${fieldPath} in ${frameId}`)
  return field
}

function inPage(
  canvasElement: HTMLElement,
  frameId: string,
  { x, y }: Point,
): Point {
  const box = frameElement(canvasElement, frameId).getBoundingClientRect()
  return { x: box.left + x, y: box.top + y }
}

function fieldContent(
  canvasElement: HTMLElement,
  frameId: string,
  fieldPath: string,
) {
  const field = fieldElement(canvasElement, frameId, fieldPath)
  return field.querySelector('.ProseMirror') ?? field
}

/** A point `inset` frame pixels into the top left of a field, in the page's client coordinates. */
export function fieldPoint(
  canvasElement: HTMLElement,
  frameId: string,
  fieldPath: string,
  inset = 4,
): Point {
  const content = fieldContent(canvasElement, frameId, fieldPath)
  const { left, top } = content.getBoundingClientRect()
  return inPage(canvasElement, frameId, { x: left + inset, y: top + inset })
}

/** Moves a mouse inside a frame's document, where `fieldPoint` is in the page. */
export function moveMouseInField(
  canvasElement: HTMLElement,
  frameId: string,
  fieldPath: string,
  inset = 4,
) {
  const content = fieldContent(canvasElement, frameId, fieldPath)
  const { left, top } = content.getBoundingClientRect()
  content.dispatchEvent(
    new PointerEvent('pointermove', {
      bubbles: true,
      clientX: left + inset,
      clientY: top + inset,
      pointerType: 'mouse',
    }),
  )
}

/** A point `gap` frame pixels past the end of a field's first line, still over the field, in the page's client coordinates. */
export function pastFirstLine(
  canvasElement: HTMLElement,
  frameId: string,
  fieldPath: string,
  gap = 24,
): Point {
  const line = fieldContent(canvasElement, frameId, fieldPath).firstElementChild
  if (!line) throw new Error(`Field ${fieldPath} in ${frameId} is empty`)
  const text = line.ownerDocument.createRange()
  text.selectNodeContents(line)
  const { right, top, height } = text.getBoundingClientRect()
  return inPage(canvasElement, frameId, {
    x: right + gap,
    y: top + height / 2,
  })
}

/** The text selected in a frame's document. */
export function selectedText(canvasElement: HTMLElement, frameId: string) {
  return frameDocument(canvasElement, frameId).getSelection()?.toString()
}

/** Dispatches pointer events of one input type on `target` at `point`. */
export function pointerAt(target: HTMLElement, point: Point) {
  return (type: string, init: PointerEventInit = {}) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        clientX: point.x,
        clientY: point.y,
        pointerId: 1,
        isPrimary: true,
        ...init,
      }),
    )
}

export function pressAt(target: HTMLElement, point: Point) {
  const touch = pointerAt(target, point)
  touch('pointerdown', { pointerType: 'touch' })
  return () => touch('pointerup', { pointerType: 'touch' })
}

export async function longPress(
  peer: NativePeer,
  target: HTMLElement,
  point: Point,
) {
  const lift = pressAt(target, point)
  await waitFor(() =>
    expect(peer.last('overlay')?.textFields).toMatchObject([
      { press: 'ready' },
    ]),
  )
  lift()
}

/** Double clicks `target` at `point`. */
export function doubleClick(target: HTMLElement, { x, y }: Point) {
  target.dispatchEvent(
    new MouseEvent('dblclick', { bubbles: true, clientX: x, clientY: y }),
  )
}

/** A remote user's awareness user. */
export const ADA = { name: 'Ada', color: '#aa3355' }

/** Waits until the local awareness state holds the native user's caret. */
export async function caretPublished(awareness: {
  getLocalState: () => Record<string, unknown> | null
}) {
  await waitFor(() =>
    expect(awareness.getLocalState()?.['cursor']).toMatchObject({
      anchor: expect.anything(),
      head: expect.anything(),
    }),
  )
}

/** An awareness caret `offset` characters into the first block of a richtext field. */
export function caretIn(
  doc: PageDocument<SchemaRegistry>,
  nodeId: string,
  fieldPath: string,
  offset = 2,
) {
  const at = Y.relativePositionToJSON(
    Y.createRelativePositionFromTypeIndex(
      firstText(doc, nodeId, fieldPath),
      offset,
    ),
  )
  return { anchor: at, head: at }
}

/** Waits until `field` activated, with the tools of a single block field. */
export async function activatedSingleBlock(
  peer: NativePeer,
  { nodeId, fieldPath }: { nodeId: string; fieldPath: string },
) {
  await waitFor(() =>
    expect(peer.last('richtext.activated')).toMatchObject({
      field: { target: { nodeId }, fieldPath },
    }),
  )
  expect(peer.last('richtext.activated')!.layout).not.toContainEqual(
    expect.objectContaining({ kind: 'list' }),
  )
}

/** Waits until `field` activated with the tools of a field holding blocks, and with what else `activated` names. */
export async function activatedWithBlocks(
  peer: NativePeer,
  field: RichtextField,
  activated: Record<string, unknown> = {},
) {
  await waitFor(() =>
    expect(peer.last('richtext.activated')).toMatchObject({
      field,
      layout: expect.arrayContaining([
        expect.objectContaining({ kind: 'list' }),
      ]),
      ...activated,
    }),
  )
}

/** Turns the page read-only and waits until `field` stopped editing. */
export async function readOnlyEnds(peer: NativePeer, field: RichtextField) {
  await peer.client.request('configure', {
    ...peer.configuration,
    readOnly: true,
  })
  await waitFor(() =>
    expect(peer.last('richtext.deactivated')).toEqual({ field }),
  )
}

/** Whether the mounted editor holds the focus. */
export function editorFocused(canvasElement: HTMLElement) {
  return mountedEditor(canvasElement).view.dom.contains(document.activeElement)
}

/** Waits until the mounted editor holds the focus, with the caret at its end. */
export async function focusedAtEnd(canvasElement: HTMLElement) {
  await waitFor(() => expect(editorFocused(canvasElement)).toBe(true))
  const { state } = mountedEditor(canvasElement)
  expect(state.selection.from).toBe(state.doc.content.size - 1)
}

/** Asks the page to edit a field in place, the caret at `initialSelection`. */
export function activateField(
  peer: NativePeer,
  nodeId: string,
  fieldPath: string,
  initialSelection: number | Point | 'end' = 'end',
) {
  return peer.client.request('richtext.activate', {
    field: {
      target: { kind: 'node', nodeId },
      fieldPath,
    },
    initialSelection,
  })
}
