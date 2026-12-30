import type { RenderSurface } from '#cms/renderer/render-surface.js'

/** Sets `styles` on the frame's `<html>` and `<body>` over any root classes mirrored from this document. */
export function forceRootStyles(
  frameDocument: Document,
  styles: Record<string, string>,
) {
  for (const element of [frameDocument.documentElement, frameDocument.body]) {
    for (const [property, value] of Object.entries(styles)) {
      element.style.setProperty(property, value, 'important')
    }
  }
}

/**
 * Keeps a frame that scrolls itself scrollable: root classes mirrored from
 * this document, such as a scroll lock, may hide its vertical overflow. The
 * horizontal overflow they set still applies.
 */
export function keepFrameScrollable(frameDocument: Document) {
  forceRootStyles(frameDocument, { 'overflow-y': 'visible' })
}

export function setFrameDirection(frameDocument: Document, dir: string) {
  frameDocument.documentElement.dir = dir
}

/**
 * Names `surface` on the `<html>` of `frameDocument` and keeps the class names
 * and `lang` of this document's `<html>`, and the class names of its `<body>`,
 * on the frame's, so fonts and variables that hang off root classes (such as
 * those of `next/font`) reach the frame. `restore` runs after every copy to
 * the `<html>`, for the classes the frame owns, such as its color scheme.
 * Returns a function that stops mirroring.
 */
export function syncFrameRoot(
  frameDocument: Document,
  surface: RenderSurface,
  restore: () => void,
) {
  const frameRoot = frameDocument.documentElement
  frameRoot.dataset['rblocksSurface'] = surface
  // An iPhone enlarges text in frames wider than its screen.
  frameRoot.style.setProperty('-webkit-text-size-adjust', '100%')
  const copyRoot = () => {
    const root = document.documentElement
    frameRoot.className = root.className
    if (root.lang) frameRoot.lang = root.lang
    restore()
  }
  const copyBody = () => {
    frameDocument.body.className = document.body.className
  }
  copyRoot()
  copyBody()
  const observer = new MutationObserver((records) => {
    const targets = new Set(records.map((record) => record.target))
    if (targets.has(document.documentElement)) copyRoot()
    if (targets.has(document.body)) copyBody()
  })
  observer.observe(document.documentElement, {
    attributeFilter: ['class', 'lang'],
  })
  observer.observe(document.body, { attributeFilter: ['class'] })
  return () => observer.disconnect()
}
