const LIST_SEPARATOR = /,\s*(?![^(]*\))/u

const entryOf = (list: string, index: number) =>
  list.split(LIST_SEPARATOR)[index]

/** The transition `element` declares for `property` (its first one by default), as Web Animations timing. */
export function transitionTiming(element: Element, property?: string) {
  const { transitionProperty, transitionDuration, transitionTimingFunction } =
    getComputedStyle(element)
  const index = property
    ? Math.max(transitionProperty.split(LIST_SEPARATOR).indexOf(property), 0)
    : 0
  return {
    duration:
      Number(entryOf(transitionDuration, index)?.slice(0, -1) ?? 0) * 1000,
    easing: entryOf(transitionTimingFunction, index) ?? 'ease',
  }
}
