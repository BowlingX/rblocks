import type { Point } from '#protocol'

export function pointOf(event: MouseEvent): Point {
  return { x: event.clientX, y: event.clientY }
}

export function passiveListeners(target: GlobalEventHandlers) {
  const controller = new AbortController()
  const on = <K extends keyof GlobalEventHandlersEventMap>(
    type: K,
    listener: (event: GlobalEventHandlersEventMap[K]) => void,
  ) =>
    target.addEventListener(type, listener, {
      signal: controller.signal,
      passive: true,
    })
  return { on, stop: () => controller.abort() }
}
