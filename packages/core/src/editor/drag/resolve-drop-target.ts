import type { RefObject } from 'react'

import type { DragSource } from '#ui/dnd-constants'

import {
  NODE_TYPE_SYMBOL_REF,
  type PageDocument,
  type SchemaRegistry,
} from '#cms'

import type { DropPosition, DropTarget, RegisteredIframe } from '../store.js'

import {
  getDropInfo,
  getElementAtPoint,
  getEmptyRootDropAtPoint,
} from '../utils.js'

type ElementHit = NonNullable<ReturnType<typeof getElementAtPoint>>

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

function isBlockedTarget(ctx: DropResolutionContext, result: ElementHit) {
  if (ctx.source !== 'internal') return false
  if (result.nodeId === ctx.draggedNodeId) return true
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

function resolveSlotOwner(result: ElementHit, position: DropPosition) {
  if (position !== 'inside' || !result.slotElement || !result.slotOwnerNodeId) {
    return {
      targetNodeId: result.nodeId,
      slotName: undefined as string | null | undefined,
    }
  }
  return {
    targetNodeId: result.slotOwnerNodeId,
    slotName: result.slotElement.dataset['slot'] ?? null,
  }
}

function resolveEmptyRootDrop(
  ctx: DropResolutionContext,
  transformedElementRef: RefObject<HTMLElement | null>,
): DropTarget | null {
  if (ctx.source !== 'create' && ctx.source !== 'symbolCreate') return null

  const emptyRoot = getEmptyRootDropAtPoint(
    transformedElementRef,
    ctx.iframes,
    ctx.clientX,
    ctx.clientY,
  )
  if (!emptyRoot) return null

  return {
    iframeId: emptyRoot.iframeId,
    nodeId: 'root',
    position: 'inside',
    direction: 'vertical',
    rect: emptyRoot.rect,
    slotName: null,
  }
}

export function resolveDropTarget(
  ctx: DropResolutionContext,
): DropTarget | null {
  const { transformedElementRef } = ctx
  if (!transformedElementRef || isBlockedSource(ctx)) return null

  const emptyRootDrop = resolveEmptyRootDrop(ctx, transformedElementRef)
  if (emptyRootDrop) return emptyRootDrop

  const result = getElementAtPoint(
    transformedElementRef,
    ctx.iframes,
    ctx.clientX,
    ctx.clientY,
    ctx.doc.ydoc.guid,
  )
  if (!result || isBlockedTarget(ctx, result)) return null

  // FIXME: Replace with schema check
  const acceptsChildren = result.element.dataset['acceptsChildren'] === 'true'
  const { position, direction } = getDropInfo(
    ctx.clientX,
    ctx.clientY,
    result.element,
    result.rect,
    acceptsChildren,
  )
  const { targetNodeId, slotName } = resolveSlotOwner(result, position)
  const draggedType = resolveDraggedType(ctx)

  if (
    draggedType &&
    !ctx.doc.canDropType(
      draggedType,
      targetNodeId,
      position,
      slotName ?? undefined,
    )
  ) {
    return null
  }

  return {
    iframeId: result.iframeId,
    nodeId: targetNodeId,
    position,
    direction,
    rect: result.rect,
    slotName,
  }
}
