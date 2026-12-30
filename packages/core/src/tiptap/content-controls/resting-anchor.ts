/** Where `element` is now, for a popup to stay at while the element moves on; scrolls along with `layer`. */
export function restingAnchor(element: HTMLElement, layer: HTMLElement) {
  const { left, top, width, height } = element.getBoundingClientRect()
  const start = layer.getBoundingClientRect()
  return {
    contextElement: layer,
    getBoundingClientRect: () => {
      const { x, y } = layer.getBoundingClientRect()
      return new DOMRect(left - start.x + x, top - start.y + y, width, height)
    },
  }
}

export type RestingAnchor = ReturnType<typeof restingAnchor>
