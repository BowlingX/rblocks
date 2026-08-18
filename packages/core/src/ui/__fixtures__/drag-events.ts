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
