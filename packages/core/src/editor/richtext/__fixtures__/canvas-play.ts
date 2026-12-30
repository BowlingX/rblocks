import { waitFor } from 'storybook/test'

import { createPointerEvent } from '#ui/__fixtures__/pointer-events.js'
import { waitForFocusWithin } from '#ui/__fixtures__/wait-for-focus.js'

/** The canvas iframe once its content is mounted; it first swaps its initial `about:blank` document for the srcdoc one. */
export function waitForCanvasIframe(canvasElement: HTMLElement) {
  return waitFor(
    () => {
      const el = canvasElement.querySelector<HTMLIFrameElement>('iframe')
      if (!el?.contentDocument?.body?.firstElementChild) {
        throw new Error('iframe content not mounted')
      }
      return el
    },
    { timeout: 5000 },
  )
}

export function screenCenter(iframeEl: HTMLIFrameElement, editor: HTMLElement) {
  const innerRect = editor.getBoundingClientRect()
  const iframeRect = iframeEl.getBoundingClientRect()
  return {
    x: iframeRect.left + innerRect.left + innerRect.width / 2,
    y: iframeRect.top + innerRect.top + innerRect.height / 2,
  }
}

export function dispatchPointerMoveAt(
  target: EventTarget,
  x: number,
  y: number,
) {
  target.dispatchEvent(createPointerEvent('pointermove', x, y))
}

export function dispatchDblClickAt(target: EventTarget, x: number, y: number) {
  for (const type of ['mousedown', 'mouseup', 'click'] as const) {
    target.dispatchEvent(
      new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        view: window,
        clientX: x,
        clientY: y,
        button: 0,
        detail: 1,
      }),
    )
  }
  target.dispatchEvent(
    new MouseEvent('dblclick', {
      bubbles: true,
      cancelable: true,
      view: window,
      clientX: x,
      clientY: y,
      button: 0,
      detail: 2,
    }),
  )
}

/**
 * Double-clicks the richtext field inside the canvas iframe until inline
 * editing activates, then returns the contenteditable element once it holds
 * focus.
 */
export async function startInlineEditing(
  canvasElement: HTMLElement,
  iframeEl: HTMLIFrameElement,
  fieldPath: string,
) {
  const iframeDoc = iframeEl.contentDocument!
  const fieldEditor = await waitFor(
    () => {
      const fieldNode = iframeDoc.querySelector<HTMLElement>(
        `[data-richtext-field="${fieldPath}"]`,
      )
      const editor = fieldNode?.querySelector<HTMLElement>('.ProseMirror')
      if (!editor) throw new Error('field editor missing')
      return editor
    },
    { timeout: 5000 },
  )
  const editable = await waitFor(
    () => {
      const active = iframeDoc.querySelector<HTMLElement>(
        `[data-richtext-field="${fieldPath}"] [contenteditable="true"]`,
      )
      if (active) return active

      const { x, y } = screenCenter(iframeEl, fieldEditor)
      const target =
        canvasElement.ownerDocument.elementFromPoint(x, y) ?? window
      dispatchDblClickAt(target, x, y)

      const el = iframeDoc.querySelector<HTMLElement>(
        `[data-richtext-field="${fieldPath}"] [contenteditable="true"]`,
      )
      if (!el) throw new Error('field did not become editable')
      return el
    },
    { timeout: 8000, interval: 250 },
  )
  return waitForFocusWithin(editable)
}

/** Clicks an element inside the canvas iframe, in its own realm. */
export function clickInsideIframe(target: HTMLElement) {
  const view = target.ownerDocument.defaultView!
  target.dispatchEvent(
    new view.MouseEvent('click', { bubbles: true, cancelable: true }),
  )
}

/** ArrowDown with the `keyCode` ProseMirror's arrow handling reads; `userEvent` sends 0. */
export function pressArrowDownInIframe(target: HTMLElement) {
  const view = target.ownerDocument.defaultView!
  target.dispatchEvent(
    new view.KeyboardEvent('keydown', {
      key: 'ArrowDown',
      keyCode: 40,
      bubbles: true,
      cancelable: true,
    }),
  )
}

/** Selects a range inside the iframe; `userEvent` cannot cross that boundary. */
export function selectRangeInIframe(
  textNode: ChildNode,
  start: number,
  end: number,
) {
  const ownerDocument = textNode.ownerDocument!
  const range = ownerDocument.createRange()
  range.setStart(textNode, start)
  range.setEnd(textNode, end)
  const selection = ownerDocument.getSelection()!
  selection.removeAllRanges()
  selection.addRange(range)
  ownerDocument.dispatchEvent(new Event('selectionchange'))
}

/** Zooms the canvas as a pinch does, by the wheel events it forwards from the iframe of an edited field. */
export function pinchInIframe(iframeEl: HTMLIFrameElement, deltaY: number) {
  const { body, defaultView } = iframeEl.contentDocument!
  body.dispatchEvent(
    new defaultView!.WheelEvent('wheel', {
      bubbles: true,
      cancelable: true,
      deltaY,
      ctrlKey: true,
      clientX: 100,
      clientY: 100,
    }),
  )
}
