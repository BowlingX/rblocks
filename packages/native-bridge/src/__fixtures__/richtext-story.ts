import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { expect, waitFor } from 'storybook/test'
import * as Y from 'yjs'

import type { Point } from '#protocol'

import type { NativePeer } from './native-peer.js'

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

/** A point `inset` frame pixels into the top left of a field, in web view coordinates. */
export function fieldPoint(
  canvasElement: HTMLElement,
  frameId: string,
  fieldPath: string,
  inset = 4,
): Point {
  const iframe = frameElement(canvasElement, frameId)
  const box = iframe.getBoundingClientRect()
  const scale = box.width / iframe.offsetWidth
  const field = fieldElement(canvasElement, frameId, fieldPath)
  const content = field.querySelector('.ProseMirror') ?? field
  const { left, top } = content.getBoundingClientRect()
  return {
    x: box.left + (left + inset) * scale,
    y: box.top + (top + inset) * scale,
  }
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
        ...init,
      }),
    )
}

/** Puts a finger down on `target` at `point`; returns its lift. */
export function pressAt(target: HTMLElement, point: Point) {
  const touch = pointerAt(target, point)
  touch('pointerdown', { pointerType: 'touch' })
  return () => touch('pointerup', { pointerType: 'touch' })
}

/** Long presses `target` at `point` with a finger until native would show the field ready, then lifts. */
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
  const fragment = doc.getRichTextFragment(nodeId, fieldPath)!
  const text = (fragment.get(0) as Y.XmlElement).get(0) as Y.XmlText
  const at = Y.relativePositionToJSON(
    Y.createRelativePositionFromTypeIndex(text, offset),
  )
  return { anchor: at, head: at }
}

/** Waits until `field` activated, with the tools of a single block field. */
export async function activatedSingleBlock(
  peer: NativePeer,
  field: { nodeId: string; fieldPath: string },
) {
  await waitFor(() =>
    expect(peer.last('richtext.activated')).toMatchObject(field),
  )
  expect(peer.last('richtext.activated')!.layout).not.toContainEqual(
    expect.objectContaining({ kind: 'list' }),
  )
}

/** Asks the page to edit a field in place, the caret at `initialSelection`. */
export function activateField(
  peer: NativePeer,
  nodeId: string,
  fieldPath: string,
  initialSelection: number | Point | 'end' = 'end',
) {
  return peer.client.request('richtext.activate', {
    nodeId,
    fieldPath,
    initialSelection,
  })
}
