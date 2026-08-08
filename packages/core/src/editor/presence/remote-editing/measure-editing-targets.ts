import type { RefObject } from 'react'

import type { PageDocument, SchemaRegistry } from '#cms'

import type { OverlayRect, RegisteredIframe } from '../../store.js'
import type { HeldEditingTarget } from './use-held-editing-targets.js'

import { calculateElementRect, toScreenRect } from '../../selection.js'
import { getElementRect, getScale } from '../../utils.js'
import { fieldDomPath } from './field-dom-path.js'

export interface MeasuredEditingTarget {
  held: HeldEditingTarget
  iframeId: string
  rect: OverlayRect
}

interface MeasuredEntry extends MeasuredEditingTarget {
  element: Element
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

function unionRects(a: DOMRect | null, b: DOMRect): DOMRect {
  if (!a) return b
  const left = Math.min(a.left, b.left)
  const top = Math.min(a.top, b.top)
  const right = Math.max(a.right, b.right)
  const bottom = Math.max(a.bottom, b.bottom)
  return new DOMRect(left, top, right - left, bottom - top)
}

function hasSize(rect: DOMRect) {
  return rect.width > 0 || rect.height > 0
}

function textRectsOf(field: Element): DOMRect | null {
  const doc = field.ownerDocument
  const walker = doc.createTreeWalker(field, NodeFilter.SHOW_TEXT)
  const range = doc.createRange()
  let union: DOMRect | null = null
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue
    range.selectNodeContents(node)
    const rect = range.getBoundingClientRect()
    if (hasSize(rect)) union = unionRects(union, rect)
  }
  return union
}

function leafRectsOf(field: Element): DOMRect | null {
  let union: DOMRect | null = null
  for (const element of field.querySelectorAll('*')) {
    if (element.childElementCount > 0 || element.textContent?.trim()) continue
    const rect = getElementRect(element)
    if (hasSize(rect)) union = unionRects(union, rect)
  }
  return union
}

/**
 * Returns a rect based on all the content's rects
 */
function fieldContentRect(field: Element): DOMRect | null {
  const text = textRectsOf(field)
  const leaves = leafRectsOf(field)
  if (text && leaves) return unionRects(text, leaves)
  return text ?? leaves
}

function measureTargetRect(
  element: Element,
  isField: boolean,
  iframe: HTMLIFrameElement,
  scale: number,
): OverlayRect {
  if (isField) {
    const content = fieldContentRect(element)
    if (content) return toScreenRect(content, iframe, scale)
  }
  return calculateElementRect(element, iframe, scale)
}

function sameParticipant(a: HeldEditingTarget, b: HeldEditingTarget) {
  return (
    a.name === b.name &&
    a.color === b.color &&
    a.kind === b.kind &&
    a.via === b.via
  )
}

function isShadowedBy(a: MeasuredEntry, b: MeasuredEntry) {
  if (a === b || a.held.parallel) return false
  if (!sameParticipant(a.held, b.held)) return false
  if (a.element === b.element) {
    return a.held.path === undefined && b.held.path !== undefined
  }
  return a.element.contains(b.element)
}

/**
 * A participant's broad claims are implied by their more specific ones — a
 * node marker under its own field marker, a parent under a child — so only
 * the innermost marker per participant remains visible.
 */
function dropNestedTargets(measured: MeasuredEntry[]): MeasuredEntry[] {
  if (measured.length < 2) return measured
  return measured.filter(
    (entry) => !measured.some((other) => isShadowedBy(entry, other)),
  )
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

  const measured: MeasuredEntry[] = []
  for (const target of held) {
    const nodeElement = nodeElements.get(target.node)
    if (!nodeElement) continue
    const fieldElement = fieldElementOf(
      nodeElement,
      domPaths.get(target.key) ?? null,
    )
    const element = fieldElement ?? nodeElement
    const rect = measureTargetRect(
      element,
      fieldElement !== null,
      iframe,
      scale,
    )
    if (rect.width === 0 && rect.height === 0) continue
    measured.push({ held: target, iframeId, rect, element })
  }
  return dropNestedTargets(measured).map(({ held: target, rect }) => ({
    held: target,
    iframeId,
    rect,
  }))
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
