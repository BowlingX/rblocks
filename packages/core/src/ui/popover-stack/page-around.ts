import type { PopoverStackStore } from './popover-stack-store.js'

const pages = new WeakMap<Element, { store: PopoverStackStore; id: string }>()

export function registerPage(
  element: Element,
  store: PopoverStackStore,
  id: string,
) {
  pages.set(element, { store, id })
}

/** The page of a stack that holds `element`; null outside a stack. */
export function pageAround(element: Element) {
  const page = element.closest('[data-popover-page]')
  const entry = page && pages.get(page)
  if (!entry) return null
  const { store, id } = entry
  return { hold: store.hold, show: () => store.backTo(id) }
}
