export function createPointerEvent(
  type: string,
  x: number,
  y: number,
  pointerType = 'mouse',
) {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX: x,
    clientY: y,
    pointerId: 1,
    pointerType,
    button: 0,
    isPrimary: true,
  })
}

export function nextFrame(view: Window = window) {
  return new Promise<void>((resolve) => {
    view.requestAnimationFrame(() => resolve())
  })
}

export function centerOf(el: Element) {
  const rect = el.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}
