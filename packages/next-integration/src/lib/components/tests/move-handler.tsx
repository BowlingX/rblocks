'use client'

import { useEffect, useRef } from 'react'
import type { PageDocument, SchemaRegistry } from '@/lib/cms/document'
import { useEditorContext } from '@/lib/components/tests/Wrapped'

interface NodeMoveHandlerProps<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>
}

/**
 * // FIXME: Broken!!
 * Headless component that listens to editor drag/drop state
 * and executes node moves on the document.
 */
export function NodeMoveHandler<TRegistry extends SchemaRegistry>({
  doc,
}: NodeMoveHandlerProps<TRegistry>) {
  const { isDragging, draggedNodeId, dropTarget, log } = useEditorContext()

  // Track values in refs so we have them when drag ends
  const draggedNodeIdRef = useRef<string | null>(null)
  const dropTargetRef = useRef<typeof dropTarget>(null)

  // Keep refs in sync
  useEffect(() => {
    if (draggedNodeId) {
      draggedNodeIdRef.current = draggedNodeId
    }
  }, [draggedNodeId])

  useEffect(() => {
    if (dropTarget) {
      dropTargetRef.current = dropTarget
    }
  }, [dropTarget])

  // Handle drag end
  useEffect(() => {
    if (isDragging) return // Still dragging

    const nodeId = draggedNodeIdRef.current
    const target = dropTargetRef.current

    // Clear refs
    draggedNodeIdRef.current = null
    dropTargetRef.current = null

    if (!nodeId || !target) return

    const { nodeId: targetNodeId, position } = target

    try {
      if (position === 'inside') {
        doc.moveNode(nodeId, targetNodeId)
        log?.(`Moved ${nodeId} inside ${targetNodeId}`)
      } else {
        const targetParent = doc.tree.getNodeParentFromKey(targetNodeId)
        if (!targetParent) {
          log?.(`Cannot move: target has no parent`)
          return
        }

        const siblings = doc.getChildren(targetParent)
        const targetIndex = siblings.indexOf(targetNodeId)

        if (targetIndex === -1) {
          log?.(`Cannot move: target not found in siblings`)
          return
        }

        const insertIndex =
          position === 'before' ? targetIndex : targetIndex + 1

        doc.moveNode(nodeId, targetParent, insertIndex)
        log?.(
          `Moved ${nodeId} ${position} ${targetNodeId} (index ${insertIndex})`,
        )
      }
    } catch (err) {
      log?.(`Move failed: ${err instanceof Error ? err.message : err}`)
    }
  }, [isDragging, doc, log])

  return null
}
