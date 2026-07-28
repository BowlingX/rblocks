import type { RefObject } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import type { OverlayRect, RegisteredIframe } from '../../store.js'
import type { HeldEditingTarget } from './use-held-editing-targets.js'

import { calculateElementRect } from '../../selection.js'
import { getScale } from '../../utils.js'
import { fieldDomPath } from './field-dom-path.js'

export interface MeasuredEditingTarget {
  held: HeldEditingTarget
  iframeId: string
  rect: OverlayRect
}

function fieldElementOf(
  nodeElement: Element,
  domPath: string | null,
): Element | null {
  if (!domPath) return null
  const field = nodeElement.querySelector(`[data-richtext-field="${domPath}"]`)
  if (!field) return null
  const symbolBoundary = field.closest('[data-symbol-ref]')
  if (symbolBoundary && nodeElement.contains(symbolBoundary)) return null
  return field
}

function fieldDomPaths(
  doc: PageDocument<SchemaRegistry> | null,
  held: HeldEditingTarget[],
): Map<string, string | null> {
  const domPaths = new Map<string, string | null>()
  for (const target of held) {
    domPaths.set(
      target.key,
      target.path !== undefined && doc
        ? fieldDomPath(doc, target.node, target.path)
        : null,
    )
  }
  return domPaths
}

function measureIframeTargets(
  iframe: HTMLIFrameElement,
  iframeId: string,
  scale: number,
  held: HeldEditingTarget[],
  domPaths: Map<string, string | null>,
  selector: string,
): MeasuredEditingTarget[] {
  const iframeDoc = iframe.contentWindow?.document
  if (!iframeDoc) return []

  const nodeElements = new Map<string, Element>()
  for (const element of iframeDoc.querySelectorAll<HTMLElement>(selector)) {
    const nodeId = element.dataset['nodeId']
    if (nodeId) nodeElements.set(nodeId, element)
  }

  const measured: MeasuredEditingTarget[] = []
  for (const target of held) {
    const nodeElement = nodeElements.get(target.node)
    if (!nodeElement) continue
    const element =
      fieldElementOf(nodeElement, domPaths.get(target.key) ?? null) ??
      nodeElement
    const rect = calculateElementRect(element, iframe, scale)
    if (rect.width === 0 && rect.height === 0) continue
    measured.push({ held: target, iframeId, rect })
  }
  return measured
}

export function measureEditingTargets(
  transformedElementRef: RefObject<HTMLElement | null>,
  iframes: Map<string, RegisteredIframe>,
  doc: PageDocument<SchemaRegistry> | null,
  held: HeldEditingTarget[],
): MeasuredEditingTarget[] {
  if (held.length === 0 || !transformedElementRef.current) return []
  const scale = getScale(transformedElementRef)
  const domPaths = fieldDomPaths(doc, held)
  const selector = [
    ...new Set(held.map((target) => `[data-node-id="${target.node}"]`)),
  ].join(', ')

  const measured: MeasuredEditingTarget[] = []
  for (const { id, iframeRef } of iframes.values()) {
    const iframe = iframeRef.current
    if (!iframe) continue
    measured.push(
      ...measureIframeTargets(iframe, id, scale, held, domPaths, selector),
    )
  }
  return measured
}
