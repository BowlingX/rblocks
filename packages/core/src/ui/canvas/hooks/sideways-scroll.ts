function canScroll(element: Element, deltaX: number) {
  const room = element.scrollWidth - element.clientWidth
  if (room < 1) return false
  const { overflowX, direction } = getComputedStyle(element)
  if (overflowX !== 'auto' && overflowX !== 'scroll') return false
  const start = direction === 'rtl' ? -room : 0
  return deltaX > 0
    ? element.scrollLeft < start + room - 1
    : element.scrollLeft > start + 1
}

/** What a sideways gesture scrolls in the page, such as a wide table, inside of what listens to it. */
export function sidewaysScroller(
  { target, currentTarget }: Event,
  deltaX: number,
  deltaY: number,
) {
  if (Math.abs(deltaX) <= Math.abs(deltaY)) return null
  let element = target as Element | null
  while (element && element !== currentTarget) {
    if (element === element.ownerDocument.body) return null
    if (canScroll(element, deltaX)) return element
    element = element.parentElement
  }
  return null
}

export const isOverSidewaysScroller = (event: Event) =>
  !!(sidewaysScroller(event, 1, 0) ?? sidewaysScroller(event, -1, 0))
