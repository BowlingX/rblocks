'use client'

import { useCallback, useSyncExternalStore } from 'react'

/**
 * Whether the element's own document currently renders the dark scheme,
 * observed from the `dark` class on its root element. Works inside any
 * iframe without depending on a theme context.
 */
export function useDocumentDarkScheme(element: HTMLElement | null): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!element) return () => {}
      const observer = new MutationObserver(onChange)
      observer.observe(element.ownerDocument.documentElement, {
        attributes: true,
        attributeFilter: ['class'],
      })
      return () => observer.disconnect()
    },
    [element],
  )

  return useSyncExternalStore(
    subscribe,
    () =>
      element?.ownerDocument.documentElement.classList.contains('dark') ??
      false,
    () => false,
  )
}
