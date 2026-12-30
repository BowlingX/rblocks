import { useLayoutEffect } from 'react'

import type { Configure } from '#protocol'

/** Colors what the page draws around edited content like native; frames copy the page's styles. */
export function useAccent(accent: Configure['accent'] | undefined) {
  useLayoutEffect(() => {
    if (!accent) return
    const style = document.createElement('style')
    style.textContent = `:root { --blocks-editing-accent: light-dark(${accent.light}, ${accent.dark}); }`
    document.head.append(style)
    return () => style.remove()
  }, [accent])
}
