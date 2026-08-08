import type { Insets } from '#ui/canvas'

export type ChromeInsets = Required<Insets>

const GAP = 16
const ZERO: ChromeInsets = { top: 0, right: 0, bottom: 0, left: 0 }

export function getChromeInsets(): ChromeInsets {
  if (typeof document === 'undefined') return ZERO

  const topbar = document.querySelector('[data-blocks-topbar]')
  const leftSidebar = document.querySelector('[data-position="left"]')
  const rightSidebar = document.querySelector('[data-position="right"]')
  if (!topbar && !leftSidebar && !rightSidebar) return ZERO

  const viewportWidth = window.innerWidth

  const top = (topbar ? topbar.getBoundingClientRect().bottom : 0) + GAP
  const left =
    Math.max(0, leftSidebar?.getBoundingClientRect().right ?? 0) + GAP
  const right =
    Math.max(
      0,
      viewportWidth -
        (rightSidebar?.getBoundingClientRect().left ?? viewportWidth),
    ) + GAP

  return { top, right, bottom: GAP, left }
}

const INSETS_TTL_MS = 100

let cache = { at: -Infinity, insets: ZERO }

export function getCachedChromeInsets(): ChromeInsets {
  const now = performance.now()
  if (now - cache.at > INSETS_TTL_MS) {
    cache = { at: now, insets: getChromeInsets() }
  }
  return cache.insets
}

export function resetChromeInsetsCache() {
  cache = { at: -Infinity, insets: ZERO }
}
