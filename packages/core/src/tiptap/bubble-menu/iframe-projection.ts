import type { Editor } from '@tiptap/core'

import { caretCoords } from '#tiptap/caret-coords.js'

export interface VirtualElement {
  getBoundingClientRect: () => DOMRect
  getClientRects?: () => DOMRectList
}

interface IframeProjectionParams {
  editor: Editor | null
  iframeEl: HTMLIFrameElement | null
  /**
   * Returns the canvas zoom factor (the scale applied to the transformed
   * canvas element). Pass `() => 1` if the canvas is not transformed.
   */
  getScale?: () => number
}

/**
 * Builds a floating-ui virtual element that projects the editor's current
 * selection rect — measured inside the iframe — into the parent document's
 * viewport coordinates so floating-ui can position the bubble menu over it.
 *
 * Translation: `parent = iframeRect + local * scale`. Width/height are
 * multiplied by scale because the iframe is rendered scaled into the parent.
 */
export function buildIframeVirtualElement({
  editor,
  iframeEl,
  getScale,
}: IframeProjectionParams) {
  if (!editor || editor.isDestroyed || !iframeEl) return null

  const getRect = () => {
    const view = editor.view
    const { from, to } = editor.state.selection
    const start = caretCoords(view, from)
    const end = from === to ? start : caretCoords(view, to)

    const localLeft = Math.min(start.left, end.left)
    const localRight = Math.max(start.right, end.right)
    const localTop = Math.min(start.top, end.top)
    const localBottom = Math.max(start.bottom, end.bottom)

    const iframeRect = iframeEl.getBoundingClientRect()
    const scale = getScale?.() ?? 1

    const x = iframeRect.left + localLeft * scale
    const y = iframeRect.top + localTop * scale
    const width = (localRight - localLeft) * scale
    const height = (localBottom - localTop) * scale

    return new DOMRect(x, y, width, height)
  }

  return {
    getBoundingClientRect: getRect,
    getClientRects: () => {
      const rect = getRect()
      return [rect] as unknown as DOMRectList
    },
  }
}
