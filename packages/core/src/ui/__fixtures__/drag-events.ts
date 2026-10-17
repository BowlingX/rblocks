import { createEvent, fireEvent } from 'storybook/test'

export interface Point {
  x: number
  y: number
}

type DragEventName = 'dragStart' | 'dragEnter' | 'dragOver' | 'drop' | 'dragEnd'

// createEvent drops DataTransfer data, so the shared instance is pinned afterwards.
export function dispatchDragEvent(
  el: Element,
  name: DragEventName,
  dataTransfer: DataTransfer,
  point: Point,
) {
  const event = createEvent[name](el, {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: point.x,
    clientY: point.y,
  })
  Object.defineProperty(event, 'dataTransfer', {
    value: dataTransfer,
    configurable: true,
  })
  return fireEvent(el, event)
}

/** Presses `handle`, drags `source` onto `target` in their own window and resolves with the last drag image set. */
export async function dragWithDragImage(
  source: Element,
  target: Element,
  handle: Element = source,
) {
  const dataTransfer = new source.ownerDocument.defaultView!.DataTransfer()
  const dragImages: Element[] = []
  dataTransfer.setDragImage = (image) => {
    dragImages.push(image)
  }
  const origin = { x: 0, y: 0 }
  fireEvent.mouseDown(handle)
  await dispatchDragEvent(source, 'dragStart', dataTransfer, origin)
  await dispatchDragEvent(target, 'drop', dataTransfer, origin)
  await dispatchDragEvent(source, 'dragEnd', dataTransfer, origin)
  return dragImages.at(-1)
}
