import type { EditorFrame, ViewportPresetId } from '@rblocks/core/viewport'

import { getElementRect } from '@rblocks/core/internal/editor/utils.js'
import { attributeSelector } from '@rblocks/core/utils/attribute-selector'

import { ToolError } from '#tools/result.js'

/** The first canvas frame of the viewport and width asked for; a tool error lists the frames where there is none. */
export function canvasFrame(
  frames: readonly EditorFrame[],
  { viewport, width }: { viewport?: ViewportPresetId; width?: number },
) {
  const frame = frames.find(
    (candidate) =>
      (viewport === undefined || candidate.viewport === viewport) &&
      (width === undefined || candidate.width === width),
  )
  if (frame) return frame
  const shown = frames.map((each) => `${each.viewport} (${each.width})`)
  throw new ToolError(
    `The canvas shows no such frame. It shows: ${shown.join(', ')}.`,
  )
}

export function frameBody(
  iframe: HTMLIFrameElement | null | undefined,
  viewport: ViewportPresetId,
) {
  const body = iframe?.contentDocument?.body
  if (body?.firstElementChild) return body
  throw new ToolError(
    `The ${viewport} canvas frame has not rendered the document yet; try again shortly.`,
  )
}

/** The node's box in the frame body, measured through `display: contents` wrappers. */
export function nodeClip(body: HTMLElement, nodeId: string) {
  const element = body.querySelector(attributeSelector('data-node-id', nodeId))
  if (!element) {
    throw new ToolError(`Node "${nodeId}" is not rendered on the canvas.`)
  }
  const rect = getElementRect(element)
  if (rect.width < 1 || rect.height < 1) {
    throw new ToolError(`Node "${nodeId}" renders nothing visible.`)
  }
  const origin = body.getBoundingClientRect()
  const x = Math.max(0, Math.floor(rect.left - origin.left))
  const y = Math.max(0, Math.floor(rect.top - origin.top))
  return {
    x,
    y,
    width: Math.ceil(rect.right - origin.left) - x,
    height: Math.ceil(rect.bottom - origin.top) - y,
  }
}
