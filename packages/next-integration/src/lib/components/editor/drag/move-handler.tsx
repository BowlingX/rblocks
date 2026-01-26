'use client';

import { memo, useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { PageDocument, SchemaRegistry } from '@/lib/cms/document';
import { useEditorStore } from '../store';

interface NodeMoveHandlerProps<TRegistry extends SchemaRegistry> {
  doc: PageDocument<TRegistry>;
}

/**
 * Headless component that listens to editor drag/drop state
 * and executes node moves on the document.
 */
function NodeMoveHandlerInner<TRegistry extends SchemaRegistry>({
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
        doc.moveNodeRelativeTo(
          nodeId,
          targetNodeId,
          position,
          slotName ?? undefined,
        );
        log?.(
          `Moved ${nodeId} ${position} ${targetNodeId}${slotName ? ` (slot: ${slotName})` : ''}`,
        );
      } catch (err) {
        log?.(`Move failed: ${err instanceof Error ? err.message : err}`);
      }
    }
  }, [isDragging, draggedNodeId, dropTarget, doc, log]);

  return null;
}

export const NodeMoveHandler = memo(
  NodeMoveHandlerInner,
) as typeof NodeMoveHandlerInner;
