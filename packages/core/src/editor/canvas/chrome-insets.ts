import type { Insets } from '#ui/canvas'

const GAP = 16
const ZERO: Insets = { top: 0, right: 0, bottom: 0, left: 0 }

export function getChromeInsets(): Insets {
  if (typeof document === 'undefined') return ZERO

  const topbar = document.querySelector('[data-blocks-topbar]')
  if (!topbar) return ZERO

  const viewportWidth = window.innerWidth
  const leftSidebar = document.querySelector('[data-position="left"]')
  const rightSidebar = document.querySelector('[data-position="right"]')

  const top = topbar.getBoundingClientRect().bottom + GAP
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
