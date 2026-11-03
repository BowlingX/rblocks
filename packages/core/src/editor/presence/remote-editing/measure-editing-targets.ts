import { isEqual } from 'es-toolkit'

import type { PageDocument, SchemaRegistry } from '#cms'
import type { FrameSurface } from '#editor/frame-surface.js'
import type { OverlayRect } from '#editor/store.js'

import {
  getElementRect,
  getScale,
  toScreenRect,
  unionRects,
} from '#editor/utils.js'
import { attributeSelector } from '#utils/attribute-selector'

import type { HeldEditingTarget } from './use-held-editing-targets.js'

import { participantKey } from '../participants.js'
import { fieldDomPath } from './field-dom-path.js'

export interface MeasuredEditingTarget {
  held: HeldEditingTarget
  iframeId: string
  rect: OverlayRect
}

export const measuredKey = (target: MeasuredEditingTarget) =>
  `${target.held.key}#${target.iframeId}`

export function reuseMeasuredTargets(
  prev: MeasuredEditingTarget[],
  next: MeasuredEditingTarget[],
) {
  const prevByKey = new Map(prev.map((target) => [measuredKey(target), target]))
  const merged = next.map((target) => {
    const previous = prevByKey.get(measuredKey(target))
    return previous && isEqual(previous, target) ? previous : target
  })
  const unchanged =
    merged.length === prev.length &&
    merged.every((target, index) => target === prev[index])
  return unchanged ? prev : merged
}

interface MeasuredEntry extends MeasuredEditingTarget {
  element: Element
}

function insideOwnSymbol(field: Element, nodeElement: Element) {
  const boundary = field.closest('[data-symbol-ref]')
  return boundary !== null && nodeElement.contains(boundary)
}

/** The richtext field `domPath` names inside a node, unless it belongs to a symbol the node holds; null without one. */
export function editingFieldElement(
  nodeElement: Element,
  domPath: string | null | undefined,
) {
  if (!domPath) return null
  const field = nodeElement.querySelector(
    attributeSelector('data-richtext-field', domPath),
  )
  if (!field) return null
  return insideOwnSymbol(field, nodeElement) ? null : field
}

function fieldDomPaths(
  doc: PageDocument<SchemaRegistry> | null,
  held: HeldEditingTarget[],
) {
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

function hasSize(rect: { width: number; height: number }) {
  return rect.width > 0 || rect.height > 0
}

function textRectsOf(field: Element) {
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

function isTextlessLeaf(element: Element) {
  return element.childElementCount === 0 && !element.textContent?.trim()
}

function leafRectsOf(field: Element) {
  let union: DOMRect | null = null
  for (const element of field.querySelectorAll('*')) {
    if (!isTextlessLeaf(element)) continue
    const rect = getElementRect(element)
    if (hasSize(rect)) union = unionRects(union, rect)
  }
  return union
}

/**
 * The rendered content of a richtext field, rather than its box: the editor
 * wrapper is a full-width block, while the visible text is constrained by the
 * block nodes inside it.
 */
function fieldContentRect(field: Element) {
  const text = textRectsOf(field)
  const leaves = leafRectsOf(field)
  return leaves ? unionRects(text, leaves) : text
}

/** What an editing marker covers in its frame's coordinates: the rendered content of the claimed field, else its box, else the node. */
export function editingTargetRect(field: Element | null, node: Element) {
  return (field && fieldContentRect(field)) ?? getElementRect(field ?? node)
}

function mayShadow(a: MeasuredEntry, b: MeasuredEntry) {
  return (
    a !== b &&
    !a.held.parallel &&
    participantKey(a.held) === participantKey(b.held)
  )
}

function shadowedOnSameElement(a: MeasuredEntry, b: MeasuredEntry) {
  return a.held.path === undefined && b.held.path !== undefined
}

function isShadowedBy(a: MeasuredEntry, b: MeasuredEntry) {
  if (!mayShadow(a, b)) return false
  if (a.element === b.element) return shadowedOnSameElement(a, b)
  return a.element.contains(b.element)
}

/**
 * A participant's broad claims are implied by their more specific ones — a
 * node marker under its own field marker, a parent under a child — so only
 * the innermost marker per participant remains visible.
 */
function dropNestedTargets(measured: MeasuredEntry[]) {
  return measured.filter(
    (entry) => !measured.some((other) => isShadowedBy(entry, other)),
  )
}

function collectNodeElements(iframeDoc: Document, selector: string) {
  const nodeElements = new Map<string, Element>()
  for (const element of iframeDoc.querySelectorAll<HTMLElement>(selector)) {
    const nodeId = element.dataset['nodeId']
    if (nodeId) nodeElements.set(nodeId, element)
  }
  return nodeElements
}

interface IframeMeasureContext {
  iframe: HTMLIFrameElement
  iframeId: string
  scale: number
  nodeElements: Map<string, Element>
  domPaths: Map<string, string | null>
}

function measureHeldTarget(
  context: IframeMeasureContext,
  target: HeldEditingTarget,
) {
  const nodeElement = context.nodeElements.get(target.node)
  if (!nodeElement) return null
  const fieldElement = editingFieldElement(
    nodeElement,
    context.domPaths.get(target.key),
  )
  const rect = toScreenRect(
    editingTargetRect(fieldElement, nodeElement),
    context.iframe,
    context.scale,
  )
  if (!hasSize(rect)) return null
  return {
    held: target,
    iframeId: context.iframeId,
    rect,
    element: fieldElement ?? nodeElement,
  }
}

function measureHeldTargets(
  context: IframeMeasureContext,
  held: HeldEditingTarget[],
) {
  const measured: MeasuredEntry[] = []
  for (const target of held) {
    const entry = measureHeldTarget(context, target)
    if (entry) measured.push(entry)
  }
  return dropNestedTargets(measured)
}

function measureIframeTargets(
  iframe: HTMLIFrameElement,
  iframeId: string,
  scale: number,
  held: HeldEditingTarget[],
  domPaths: Map<string, string | null>,
  selector: string,
) {
  const iframeDoc = iframe.contentWindow?.document
  if (!iframeDoc) return []

  const context: IframeMeasureContext = {
    iframe,
    iframeId,
    scale,
    nodeElements: collectNodeElements(iframeDoc, selector),
    domPaths,
  }
  return measureHeldTargets(context, held).map(({ held: target, rect }) => ({
    held: target,
    iframeId,
    rect,
  }))
}

function heldNodeSelector(held: HeldEditingTarget[]) {
  return [
    ...new Set(
      held.map((target) => attributeSelector('data-node-id', target.node)),
    ),
  ].join(', ')
}

export function measureEditingTargets(
  surface: FrameSurface,
  doc: PageDocument<SchemaRegistry> | null,
  held: HeldEditingTarget[],
) {
  if (held.length === 0 || !surface.transformedElementRef?.current) return []
  const scale = getScale(surface)
  const domPaths = fieldDomPaths(doc, held)
  const selector = heldNodeSelector(held)

  const measured: MeasuredEditingTarget[] = []
  for (const { id, iframeRef } of surface.iframes.values()) {
    const iframe = iframeRef.current
    if (!iframe) continue
    measured.push(
      ...measureIframeTargets(iframe, id, scale, held, domPaths, selector),
    )
  }
  return measured
}
