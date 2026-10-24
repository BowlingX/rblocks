import type { RefObject } from 'react'

import {
  NODE_TYPE_SYMBOL_REF,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { attributeSelector } from '#utils/attribute-selector'
import { ownValue } from '#utils/own-value.js'

import type { OverlayRect, RegisteredIframe } from '../store.js'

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
  transformedElementRef: RefObject<HTMLElement | null>,
  iframes: Map<string, RegisteredIframe>,
  clientX: number,
  clientY: number,
): DragSourceNode | null {
  const result = getElementAtPoint(
    transformedElementRef,
    iframes,
    clientX,
    clientY,
    doc.ydoc.guid,
  )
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

export function resolveDragLabel(
  doc: Doc,
  source: DragSourceNode,
  symbolFallback: string,
): string {
  const nodeName = doc.getNodeName(source.nodeId)
  if (nodeName) return nodeName

  if (source.nodeType === NODE_TYPE_SYMBOL_REF) {
    const symbolId = doc.getSymbolRefId(source.nodeId)
    if (symbolId) return doc.getSymbolName(symbolId) ?? symbolFallback
  }

  return (
    ownValue(doc.registry, source.nodeType)?.displayLabel ?? source.nodeType
  )
}
