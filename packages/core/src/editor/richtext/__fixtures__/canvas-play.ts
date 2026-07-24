import { waitFor } from 'storybook/test'

export function waitForCanvasIframe(
  canvasElement: HTMLElement,
): Promise<HTMLIFrameElement> {
  return waitFor(
    () => {
      const el = canvasElement.querySelector<HTMLIFrameElement>('iframe')
      if (!el?.contentDocument) throw new Error('iframe not mounted')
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

export function createPointerEvent(type: string, x: number, y: number) {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX: x,
    clientY: y,
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    isPrimary: true,
  })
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
 * editing activates, then returns the contenteditable element.
 */
export async function startInlineEditing(
  canvasElement: HTMLElement,
  iframeEl: HTMLIFrameElement,
  fieldPath: string,
): Promise<HTMLElement> {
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
  return waitFor(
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
}
