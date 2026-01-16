'use client';

import { useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { PageDocument, SchemaRegistry } from '@/lib/cms/document';
import { useEditorStore } from './editor-store';

interface NodeMoveHandlerProps<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>;
}

/**
 * Headless component that listens to editor drag/drop state
 * and executes node moves on the document.
 */
export function NodeMoveHandler<TRegistry extends SchemaRegistry>({
  doc,
}: NodeMoveHandlerProps<TRegistry>) {
  // Only subscribe to the specific state we need
  const { isDragging, draggedNodeId, dropTarget } = useEditorStore(
    useShallow((s) => ({
      isDragging: s.isDragging,
      draggedNodeId: s.draggedNodeId,
      dropTarget: s.dropTarget,
    })),
  );
  const log = useEditorStore((s) => s.log);

  // Track values in refs so we have them when drag ends
  const draggedNodeIdRef = useRef<string | null>(null);
  const dropTargetRef = useRef<typeof dropTarget>(null);

  // Keep refs in sync with store state
  useEffect(() => {
    if (isDragging) {
      // Update refs during drag
      // Also clear refs if store state becomes null (drag cancelled/cleared)
      draggedNodeIdRef.current = draggedNodeId;
      dropTargetRef.current = dropTarget;
    } else {
      // When drag ends, process the move and then clear refs
      const nodeId = draggedNodeIdRef.current;
      const target = dropTargetRef.current;

      // Clear refs immediately to prevent stale data
      draggedNodeIdRef.current = null;
      dropTargetRef.current = null;

      // If either is missing, don't execute the move
      if (!nodeId || !target) return;

      const { nodeId: targetNodeId, position, slotName } = target;

      try {
        // in case our node accepts children, we move it into the target slot
        if (position === 'inside' && slotName) {
          const targetWithSlot = `${targetNodeId}:${slotName}`;
          doc.moveNode(nodeId, targetWithSlot);
          log?.(
            `Moved ${nodeId} inside ${targetWithSlot}${slotName ? ` (slot: ${slotName})` : ''}`,
          );
        } else {
          const targetParent = doc.tree.getNodeParentFromKey(targetNodeId);
          if (!targetParent) {
            log?.(`Cannot move: target has no parent`);
            return;
          }

          const siblings = doc.getChildren(targetParent);
          const targetIndex = siblings.indexOf(targetNodeId);

          if (targetIndex === -1) {
            log?.(`Cannot move: target not found in siblings`);
            return;
          }

          // Check if this is a reordering (node already in target parent)
          const isReordering = siblings.includes(nodeId);

          const insertIndex = isReordering
            ? targetIndex // For reordering, use targetIndex directly
            : position === 'before'
              ? targetIndex
              : targetIndex + 1;

          doc.moveNode(nodeId, targetParent, insertIndex);
          log?.(
            `Moved ${nodeId} ${position} ${targetNodeId} (index ${insertIndex})`,
          );
        }
      } catch (err) {
        log?.(`Move failed: ${err instanceof Error ? err.message : err}`);
      }
    }
  }, [isDragging, draggedNodeId, dropTarget, doc, log]);

  return null;
}
