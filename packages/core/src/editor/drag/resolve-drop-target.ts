import type { RefObject } from 'react'

import {
  NODE_TYPE_SYMBOL_REF,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'
import { type DragSource, isCreateSource } from '#ui/dnd-constants'

import type { DropTarget, RegisteredIframe } from '../store.js'

import { EMPTY_ROOT_DROP_SELECTOR } from '../empty-canvas-placeholder.constants.js'
import { calculateElementRect } from '../selection.js'
import {
  getDropInfo,
  getElementAtPoint,
  getIframeElementScreenRect,
  getNearestIframeEntry,
  getSiblingDirection,
  iterateNodeElements,
} from '../utils.js'

type PointHit = NonNullable<ReturnType<typeof getElementAtPoint>>

export interface DropResolutionContext {
  source: Exclude<DragSource, 'none'>
  transformedElementRef: RefObject<HTMLElement | null> | null
  iframes: Map<string, RegisteredIframe>
  clientX: number
  clientY: number
  doc: PageDocument<SchemaRegistry>
  draggedNodeId: string | null
  draggedIframeId: string | null
  draggedComponentType: string | null
  draggedSymbol: { symbolId: string; name: string } | null
  getDraggedElement: (iframeId: string, nodeId: string) => Element | null
}

function isBlockedSource(ctx: DropResolutionContext) {
  if (
    ctx.source === 'symbolCreate' &&
    ctx.draggedSymbol?.symbolId === ctx.doc.documentId
  ) {
    return true
  }
  return ctx.source === 'internal' && !ctx.draggedIframeId
}

function isBlockedTarget(ctx: DropResolutionContext, result: PointHit) {
  if (ctx.source !== 'internal') return false
  if (!ctx.draggedIframeId || !ctx.draggedNodeId) return false

  const draggedEl = ctx.getDraggedElement(
    ctx.draggedIframeId,
    ctx.draggedNodeId,
  )
  return draggedEl?.contains(result.element) ?? false
}

function resolveDraggedType(ctx: DropResolutionContext) {
  if (ctx.source === 'create') return ctx.draggedComponentType
  if (ctx.source === 'symbolCreate') return NODE_TYPE_SYMBOL_REF
  return ctx.draggedNodeId ? ctx.doc.getNodeType(ctx.draggedNodeId) : null
}

function resolveEnteredSlotName(entry: Element, candidate: Element) {
  const slotElement = entry.closest<HTMLElement>('[data-slot]')
  if (slotElement?.closest('[data-node-id]') !== candidate) return
  return slotElement.dataset['slot']
}

function acceptsInsideDrop(
  ctx: DropResolutionContext,
  candidate: HTMLElement,
  nodeId: string,
  draggedType: string | null,
  slotName: string | undefined,
) {
  // FIXME: Replace with schema check
  if (candidate.dataset['acceptsChildren'] !== 'true') return false
  if (!draggedType) return true
  return ctx.doc.canDropType(draggedType, nodeId, 'inside', slotName)
}

type NearestIframe = NonNullable<ReturnType<typeof getNearestIframeEntry>>

function canDropAtRoot(ctx: DropResolutionContext, lastChildId?: string) {
  const draggedType = resolveDraggedType(ctx)
  if (!draggedType) return true
  return ctx.doc.canDropType(
    draggedType,
    lastChildId ?? 'root',
    lastChildId ? 'after' : 'inside',
  )
}

function resolveEmptyRootTarget(
  nearest: NearestIframe,
  transformedElementRef: RefObject<HTMLElement | null>,
): DropTarget | null {
  const hit = getIframeElementScreenRect(
    transformedElementRef,
    nearest.iframe,
    EMPTY_ROOT_DROP_SELECTOR,
  )
  if (!hit) return null

  return {
    iframeId: nearest.iframeId,
    nodeId: 'root',
    position: 'inside',
    direction: 'vertical',
    rect: hit.rect,
    slotName: null,
  }
}

function resolveAppendTarget(
  nearest: NearestIframe,
  lastChildId: string,
  transformedElementRef: RefObject<HTMLElement | null>,
): DropTarget | null {
  const hit = getIframeElementScreenRect(
    transformedElementRef,
    nearest.iframe,
    `[data-node-id="${lastChildId}"]`,
  )
  if (!hit) return null

  return {
    iframeId: nearest.iframeId,
    nodeId: lastChildId,
    position: 'after',
    direction: getSiblingDirection(hit.element),
    rect: hit.rect,
  }
}

function resolveRootFallback(
  ctx: DropResolutionContext,
  transformedElementRef: RefObject<HTMLElement | null>,
): DropTarget | null {
  if (!isCreateSource(ctx.source)) return null

  const lastChildId = ctx.doc.getChildren('root').at(-1)
  if (!canDropAtRoot(ctx, lastChildId)) return null

  const nearest = getNearestIframeEntry(ctx.iframes, ctx.clientX, ctx.clientY)
  if (!nearest) return null

  return lastChildId
    ? resolveAppendTarget(nearest, lastChildId, transformedElementRef)
    : resolveEmptyRootTarget(nearest, transformedElementRef)
}

export function resolveDropTarget(
  ctx: DropResolutionContext,
): DropTarget | null {
  const { transformedElementRef } = ctx
  if (!transformedElementRef || isBlockedSource(ctx)) return null

  return (
    resolveNodeDrop(ctx, transformedElementRef) ??
    resolveRootFallback(ctx, transformedElementRef)
  )
}

function resolveNodeDrop(
  ctx: DropResolutionContext,
  transformedElementRef: RefObject<HTMLElement | null>,
): DropTarget | null {
  const result = getElementAtPoint(
    transformedElementRef,
    ctx.iframes,
    ctx.clientX,
    ctx.clientY,
    ctx.doc.ydoc.guid,
  )
  if (!result || isBlockedTarget(ctx, result)) return null

  const draggedType = resolveDraggedType(ctx)
  let entry: Element = result.hit.target

  for (const { element, nodeId } of iterateNodeElements(
    result.hit.target,
    ctx.doc.ydoc.guid,
  )) {
    if (nodeId === ctx.draggedNodeId) return null

    const target = resolveCandidateDrop(
      ctx,
      result,
      element,
      nodeId,
      entry,
      draggedType,
    )
    entry = element
    if (target) return target
  }

  return null
}

function resolveCandidateDrop(
  ctx: DropResolutionContext,
  result: PointHit,
  candidate: HTMLElement,
  nodeId: string,
  entry: Element,
  draggedType: string | null,
): DropTarget | null {
  const slotName = resolveEnteredSlotName(entry, candidate)
  const acceptsInside = acceptsInsideDrop(
    ctx,
    candidate,
    nodeId,
    draggedType,
    slotName,
  )
  if (
    draggedType &&
    !acceptsInside &&
    !ctx.doc.canDropType(draggedType, nodeId, 'before')
  ) {
    return null
  }

  const rect =
    candidate === result.element
      ? result.rect
      : calculateElementRect(candidate, result.hit.iframe, result.hit.scale)
  const { position, direction } = getDropInfo(
    ctx.clientX,
    ctx.clientY,
    candidate,
    rect,
    acceptsInside,
  )

  if (
    position !== 'inside' &&
    draggedType &&
    !ctx.doc.canDropType(draggedType, nodeId, position)
  ) {
    return null
  }

  return {
    iframeId: result.iframeId,
    nodeId,
    position,
    direction,
    rect,
    slotName: position === 'inside' ? slotName : undefined,
  }
}
