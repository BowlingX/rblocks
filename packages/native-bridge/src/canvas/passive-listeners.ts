import type { Point } from '#protocol'

export function pointOf(event: MouseEvent): Point {
  return { x: event.clientX, y: event.clientY }
}

export function passiveListeners(target: HTMLElement) {
  const controller = new AbortController()
  const on = <K extends keyof HTMLElementEventMap>(
    type: K,
    listener: (event: HTMLElementEventMap[K]) => void,
  ) =>
    target.addEventListener(type, listener, {
      signal: controller.signal,
      passive: true,
    })
  return { on, stop: () => controller.abort() }
}
