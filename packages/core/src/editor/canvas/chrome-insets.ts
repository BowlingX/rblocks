import type { Insets } from '#ui/canvas'

export type ChromeInsets = Required<Insets>

const GAP = 16
const ZERO: ChromeInsets = { top: 0, right: 0, bottom: 0, left: 0 }

const rootCache = new WeakMap<HTMLElement, ParentNode>()

export function chromeRootOf(canvasElement: HTMLElement | null | undefined) {
  if (!canvasElement) return document
  let root = rootCache.get(canvasElement)
  if (!root) {
    root = canvasElement.closest('[data-editor-root]') ?? document
    rootCache.set(canvasElement, root)
  }
  return root
}

function queryChrome(root: ParentNode, selector: string) {
  const scoped = root.querySelector(selector)
  if (scoped || root === document) return scoped
  return document.querySelector(selector)
}

export function getChromeInsets(root: ParentNode = document) {
  const topbar = queryChrome(root, '[data-blocks-topbar]')
  const leftSidebar = queryChrome(root, '[data-position="left"]')
  const rightSidebar = queryChrome(root, '[data-position="right"]')
  const bottomBar = queryChrome(root, '[data-blocks-bottom-bar]')
  if (!topbar && !leftSidebar && !rightSidebar && !bottomBar) return ZERO

  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight

  const top = (topbar ? topbar.getBoundingClientRect().bottom : 0) + GAP
  const left =
    Math.max(0, leftSidebar?.getBoundingClientRect().right ?? 0) + GAP
  const right =
    Math.max(
      0,
      viewportWidth -
        (rightSidebar?.getBoundingClientRect().left ?? viewportWidth),
    ) + GAP

  const bottom =
    Math.max(
      0,
      viewportHeight -
        (bottomBar?.getBoundingClientRect().top ?? viewportHeight),
    ) + GAP

  return { top, right, bottom, left }
}

export function getChromeInsetsFor(
  canvasElement: HTMLElement | null | undefined,
) {
  return getChromeInsets(chromeRootOf(canvasElement))
}

const INSETS_TTL_MS = 100

let cache = new WeakMap<ParentNode, { at: number; insets: ChromeInsets }>()

export function getCachedChromeInsets(root: ParentNode = document) {
  const now = performance.now()
  const entry = cache.get(root)
  if (entry && now - entry.at <= INSETS_TTL_MS) {
    return entry.insets
  }
  const insets = getChromeInsets(root)
  cache.set(root, { at: now, insets })
  return insets
}

export function getCachedChromeInsetsFor(
  canvasElement: HTMLElement | null | undefined,
) {
  return getCachedChromeInsets(chromeRootOf(canvasElement))
}

export function resetChromeInsetsCache() {
  cache = new WeakMap()
}
