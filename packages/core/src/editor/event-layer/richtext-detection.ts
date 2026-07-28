import type { OverlayRect } from '../store.js'
import type { ElementHit } from '../utils.js'

import { getElementRect } from '../utils.js'

export interface RichTextAtPointResult {
  iframeId: string
  nodeId: string
  fieldPath: string
  /** Bounding rect in screen coordinates (scaled) */
  screenRect: OverlayRect
}

export function isPointInRect(
  x: number,
  y: number,
  rect: OverlayRect,
): boolean {
  return (
    x >= rect.left &&
    x <= rect.left + rect.width &&
    y >= rect.top &&
    y <= rect.top + rect.height
  )
}

export function getRichTextAtPoint(
  hit: ElementHit,
): RichTextAtPointResult | null {
  const { iframeId, iframeRect, iframeX, iframeY, scale, target } = hit

  let richTextElement = target.closest<HTMLElement>('[data-richtext-field]')

  const nodeElement =
    richTextElement?.closest<HTMLElement>('[data-node-id]') ??
    target.closest<HTMLElement>('[data-node-id]')

  // display:contents fields don't receive hits in their margin area, so fall
  // back to a bounds check against richtext fields inside the node.
  if (!richTextElement && nodeElement) {
    const nodeRichTextElements = nodeElement.querySelectorAll<HTMLElement>(
      '[data-richtext-field]',
    )

    for (const el of nodeRichTextElements) {
      const rect = getElementRect(el)
      if (isPointInRect(iframeX, iframeY, rect)) {
        richTextElement = el
        break
      }
    }
  }

  if (!richTextElement || !nodeElement) return null
  if (richTextElement.closest('[data-symbol-ref]')) return null
  const nodeId = nodeElement.dataset['nodeId']
  const fieldPath = richTextElement.dataset['richtextField']

  if (!nodeId || !fieldPath) return null

  const localRect = getElementRect(richTextElement)

  return {
    iframeId,
    nodeId,
    fieldPath,
    screenRect: {
      top: iframeRect.top + localRect.top * scale,
      left: iframeRect.left + localRect.left * scale,
      width: localRect.width * scale,
      height: localRect.height * scale,
    },
  }
}
