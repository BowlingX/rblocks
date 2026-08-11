interface ComputeRenderedSlotsArgs {
  /** True once the scroll-parent ref has been attached (state is set). */
  hasScrollElement: boolean
  /** True when the scroll-parent has a measurable height (real browser). */
  hasLayout: boolean
  virtualItems: { index: number; start: number }[]
  scrollMargin: number
  activeId: string | null
  itemIds: string[]
  itemCount: number
  estimateSize: () => number
}

function pinActiveItem(
  result: Map<number, number>,
  activeId: string | null,
  itemIds: string[],
  estimateSize: () => number,
) {
  if (!activeId) return
  const activeIndex = itemIds.indexOf(activeId)
  if (activeIndex === -1) return
  // The drag overlay needs the active item's DOM, so force-render it
  // even if it has scrolled outside the virtualizer's window.
  if (!result.has(activeIndex)) {
    result.set(activeIndex, activeIndex * estimateSize())
  }
}

export function computeRenderedSlots({
  hasScrollElement,
  hasLayout,
  virtualItems,
  scrollMargin,
  activeId,
  itemIds,
  itemCount,
  estimateSize,
}: ComputeRenderedSlotsArgs) {
  const result = new Map<number, number>()
  if (!hasScrollElement) {
    pinActiveItem(result, activeId, itemIds, estimateSize)
    return result
  }
  if (!hasLayout) {
    const size = estimateSize()
    for (let i = 0; i < itemCount; i++) result.set(i, i * size)
    return result
  }
  for (const v of virtualItems) {
    result.set(v.index, v.start - scrollMargin)
  }
  pinActiveItem(result, activeId, itemIds, estimateSize)
  return result
}
