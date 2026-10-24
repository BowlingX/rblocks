import type { EditorFrame } from '@rblocks/core/internal/editor/editor-frames-context.jsx'
import type { RegisteredIframe } from '@rblocks/core/internal/editor/store.js'
import type { ViewportPresetId } from '@rblocks/core/ui/viewport-presets'

import { getElementRect } from '@rblocks/core/internal/editor/utils.js'
import { attributeSelector } from '@rblocks/core/utils/attribute-selector'

import { ToolError } from '#tools/result.js'

/** The canvas iframe that renders the open document at `viewport`. */
export function viewportIframe(
  frames: readonly EditorFrame[],
  iframes: ReadonlyMap<string, RegisteredIframe>,
  viewport: ViewportPresetId,
) {
  const frame = frames.find((candidate) => candidate.viewport === viewport)
  return frame && iframes.get(frame.id)?.iframeRef.current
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
