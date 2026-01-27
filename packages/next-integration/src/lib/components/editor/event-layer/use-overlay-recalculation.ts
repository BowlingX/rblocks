import { useCallback, useEffect } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { PageDocument, SchemaRegistry } from '@/lib/cms/document';
import * as iframeLayoutObserver from '../iframe-observer';
import { useRichTextEditingStore } from '../richtext/richtext-store';
import { getSelectionInfo } from '../selection';
import { useEditorStore } from '../store';
import { getElementAtPoint, scheduleAfterDomUpdate } from '../utils';
import { getRichTextAtPoint } from './richtext-detection';

/**
 * Recalculates selection and hover overlay positions in response to:
 * 1. Canvas transform ending (zoom/pan)
 * 2. Iframe layout changes (element resizes within iframe)
 * 3. Document tree structure changes (node moves/deletions via CRDT)
 *
 * Returns `recalculateHoverAtPoint` for use in pointer event handlers.
 */
export function useOverlayRecalculation(
  doc: PageDocument<SchemaRegistry> | null | undefined,
) {
  const {
    transformedElementRef,
    iframes,
    isCanvasTransforming,
    selectedIframeId,
  } = useEditorStore(
    useShallow((s) => ({
      transformedElementRef: s.transformedElementRef,
      iframes: s.iframes,
      isCanvasTransforming: s.isCanvasTransforming,
      selectedIframeId: s.selectedIframeId,
    })),
  );

  const setSelected = useEditorStore((s) => s.setSelected);
  const setHovered = useEditorStore((s) => s.setHovered);
  const setRichTextHovered = useRichTextEditingStore(
    (s) => s.setRichTextHovered,
  );

  // Shared helper: recalculate hover + richtext hover at a screen point
  const recalculateHoverAtPoint = useCallback(
    (screenX: number, screenY: number) => {
      if (!transformedElementRef) return;

      const result = getElementAtPoint(
        transformedElementRef,
        iframes,
        screenX,
        screenY,
      );
      if (result) {
        setHovered({
          iframeId: result.iframeId,
          nodeId: result.nodeId,
          rect: result.rect,
          element: result.element,
        });

        const richText = getRichTextAtPoint(
          transformedElementRef,
          iframes,
          result.iframeId,
          screenX,
          screenY,
        );
        if (richText) {
          setRichTextHovered({
            iframeId: richText.iframeId,
            nodeId: richText.nodeId,
            fieldPath: richText.fieldPath,
            rect: richText.screenRect,
          });
        } else {
          setRichTextHovered(null);
        }
      } else {
        setHovered(null);
        setRichTextHovered(null);
      }
    },
    [transformedElementRef, iframes, setHovered, setRichTextHovered],
  );

  // Recalculate selection overlay from current store state
  const recalculateSelection = useCallback(() => {
    if (!transformedElementRef) return;

    const state = useEditorStore.getState();
    const { selectedNodeId: nodeId, selectedIframeId: iframeId } = state;

    if (nodeId && iframeId) {
      const selectionInfo = getSelectionInfo(
        transformedElementRef,
        iframes,
        iframeId,
        nodeId,
      );
      if (selectionInfo) {
        setSelected(
          selectionInfo.iframeId,
          selectionInfo.nodeId,
          selectionInfo.rect,
          selectionInfo.parent?.nodeId,
          selectionInfo.parent?.rect,
        );
      }
    }
  }, [transformedElementRef, iframes, setSelected]);

  // Recalculate all overlays (selection + hover at last pointer position)
  const recalculateOverlays = useCallback(() => {
    recalculateSelection();

    const { lastPointerPosition } = useEditorStore.getState();
    if (lastPointerPosition) {
      recalculateHoverAtPoint(lastPointerPosition.x, lastPointerPosition.y);
    }
  }, [recalculateSelection, recalculateHoverAtPoint]);

  // Effect 1: Recalculate when canvas transform ends
  useEffect(() => {
    if (isCanvasTransforming || !transformedElementRef) return;
    recalculateOverlays();
  }, [isCanvasTransforming, transformedElementRef, recalculateOverlays]);

  // Effect 2: Subscribe to iframe layout observer for selection recalculation
  useEffect(() => {
    if (!transformedElementRef || !selectedIframeId) return;

    iframeLayoutObserver.subscribe(selectedIframeId, recalculateOverlays);

    return () => {
      iframeLayoutObserver.unsubscribe(selectedIframeId, recalculateOverlays);
    };
  }, [transformedElementRef, selectedIframeId, recalculateOverlays]);

  // Effect 3: Observe document tree structure changes
  useEffect(() => {
    if (!doc || !transformedElementRef) return;

    let cancelScheduled: (() => void) | null = null;

    const handleStructureChange = () => {
      cancelScheduled?.();
      cancelScheduled = scheduleAfterDomUpdate(() => {
        const state = useEditorStore.getState();
        const { selectedNodeId: nodeId, selectedIframeId: iframeId } = state;

        if (nodeId && iframeId) {
          const selectionInfo = getSelectionInfo(
            transformedElementRef,
            iframes,
            iframeId,
            nodeId,
          );
          if (selectionInfo) {
            setSelected(
              selectionInfo.iframeId,
              selectionInfo.nodeId,
              selectionInfo.rect,
              selectionInfo.parent?.nodeId,
              selectionInfo.parent?.rect,
            );
          } else {
            // Node was deleted, clear selection
            setSelected(null, null, null);
          }
        }
      });
    };

    doc.tree.observe(handleStructureChange);

    return () => {
      doc.tree.unobserve(handleStructureChange);
      cancelScheduled?.();
    };
  }, [doc, transformedElementRef, iframes, setSelected]);

  return { recalculateHoverAtPoint };
}
