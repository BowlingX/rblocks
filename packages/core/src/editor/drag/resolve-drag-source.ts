import type { PageDocument, SchemaRegistry } from '#cms'
import type { RegisteredIframe } from '#frame'

import { attributeSelector } from '#utils/attribute-selector'

import type { FrameSurface } from '../frame-surface.js'
import type { OverlayRect } from '../store.js'

import { getElementAtPoint } from '../utils.js'

export interface DragSourceNode {
  iframeId: string
  nodeId: string
  nodeType: string
  element: Element
  rect?: OverlayRect
}

type Doc = PageDocument<SchemaRegistry>

export function resolveToolbarDragSource(
  doc: Doc,
  iframes: Map<string, RegisteredIframe>,
  selection: { nodeId: string | null; iframeId: string | null },
): DragSourceNode | null {
  const { nodeId, iframeId } = selection
  if (!nodeId || !iframeId) return null

  const element = iframes
    .get(iframeId)
    ?.iframeRef.current?.contentWindow?.document.querySelector<HTMLElement>(
      attributeSelector('data-node-id', nodeId),
    )
  const nodeType = doc.getNodeType(nodeId)
  if (!element || !nodeType) return null

  return { iframeId, nodeId, nodeType, element }
}

export function resolvePointDragSource(
  doc: Doc,
  surface: FrameSurface,
  clientX: number,
  clientY: number,
): DragSourceNode | null {
  const result = getElementAtPoint(surface, clientX, clientY, doc.ydoc.guid)
  if (!result) return null

  const nodeType = doc.getNodeType(result.nodeId)
  if (!nodeType) return null

  return {
    iframeId: result.iframeId,
    nodeId: result.nodeId,
    nodeType,
    element: result.element,
    rect: result.rect,
  }
}
