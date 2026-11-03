export function isOutsideCanvas(
  target: EventTarget | null,
  canvasElement: HTMLElement | null,
) {
  return Boolean(target) && !canvasElement?.contains?.(target as Node)
}
