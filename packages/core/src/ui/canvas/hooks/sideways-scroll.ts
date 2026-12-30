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

/** Whether a gesture goes sideways over something that scrolls that way, such as a wide table, inside what listens to it. */
export function scrollsSideways(
  { target, currentTarget }: Event,
  deltaX: number,
  deltaY: number,
) {
  if (Math.abs(deltaX) <= Math.abs(deltaY)) return false
  let element = target as Element | null
  while (element && element !== currentTarget) {
    if (canScroll(element, deltaX)) return true
    element = element.parentElement
  }
  return false
}
