'use client';

import { useShallow } from 'zustand/react/shallow';
import { DropIndicator, SelectionOverlay } from './editor-overlays';
import { useEditorStore } from './editor-store';
import { getScale } from './editor-utils';

// =============================================================================
// EDITOR VISUAL OVERLAY (renders selection/drop indicators)
// =============================================================================

export function EditorVisualOverlay() {
  const {
    isCanvasTransforming,
    hoveredNodeId,
    hoveredIframeId,
    hoveredRect,
    selectedNodeId,
    selectedIframeId,
    selectedRect,
    selectedParentNodeId,
    selectedParentRect,
    isDragging,
    draggedNodeId,
    draggedIframeId,
    dropTarget,
    logs,
  } = useEditorStore(
    useShallow((s) => ({
      isCanvasTransforming: s.isCanvasTransforming,
      hoveredNodeId: s.hoveredNodeId,
      hoveredIframeId: s.hoveredIframeId,
      hoveredRect: s.hoveredRect,
      selectedNodeId: s.selectedNodeId,
      selectedIframeId: s.selectedIframeId,
      selectedRect: s.selectedRect,
      selectedParentNodeId: s.selectedParentNodeId,
      selectedParentRect: s.selectedParentRect,
      isDragging: s.isDragging,
      draggedNodeId: s.draggedNodeId,
      draggedIframeId: s.draggedIframeId,
      dropTarget: s.dropTarget,
      logs: s.logs,
    })),
  );

  const selectParent = useEditorStore((s) => s.selectParent);
  const transformedElementRef = useEditorStore((s) => s.transformedElementRef);

  const scale = transformedElementRef ? getScale(transformedElementRef) : 1;

  // Hide overlays during canvas transform
  const showOverlays = !isCanvasTransforming;

  return (
    <>
      {/* Debug info */}
      <div
        style={{
          position: 'fixed',
          top: 10,
          left: 10,
          zIndex: 1000,
          background: 'white',
          padding: '12px',
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          fontSize: '12px',
          color: '#666',
          maxWidth: '300px',
        }}
      >
        <div style={{ fontWeight: 'bold', marginBottom: '8px' }}>
          Editor POC
        </div>
        <div>
          Hovered: {hoveredNodeId ?? 'none'} ({hoveredIframeId ?? '-'})
        </div>
        <div>
          Selected: {selectedNodeId ?? 'none'} ({selectedIframeId ?? '-'})
        </div>
        <div>
          Dragging:{' '}
          {isDragging ? `${draggedNodeId} (${draggedIframeId})` : 'no'}
        </div>
        <div>Scale: {scale.toFixed(2)}</div>
        <div>
          Drop:{' '}
          {dropTarget
            ? `${dropTarget.position} "${dropTarget.nodeId}"`
            : 'none'}
        </div>
        <div
          style={{
            marginTop: '8px',
            padding: '4px',
            background: '#f5f5f5',
            borderRadius: '4px',
            fontFamily: 'monospace',
            fontSize: '10px',
            maxHeight: '60px',
            overflow: 'auto',
          }}
        >
          {logs.map((l, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: unimportant
            <div key={i}>{l}</div>
          ))}
        </div>
      </div>

      {/* Hover overlay */}
      {showOverlays &&
        hoveredRect &&
        hoveredNodeId !== selectedNodeId &&
        !isDragging && (
          <SelectionOverlay
            rect={hoveredRect}
            color="#3b82f6"
            label={hoveredNodeId ?? undefined}
          />
        )}

      {/* Parent overlay (dotted outline) */}
      {showOverlays && selectedParentRect && (
        <SelectionOverlay
          rect={selectedParentRect}
          color="#9ca3af"
          label={selectedParentNodeId ?? undefined}
          isDragging={isDragging}
          isDotted={true}
        />
      )}

      {/* Selection overlay */}
      {showOverlays && selectedRect && (
        <SelectionOverlay
          rect={selectedRect}
          color="#22c55e"
          label={selectedNodeId ?? undefined}
          isDragging={isDragging}
          showToolbar={true}
          onSelectParent={selectedParentNodeId ? selectParent : undefined}
        />
      )}

      {/* Drop indicator */}
      {showOverlays && dropTarget && <DropIndicator target={dropTarget} />}
    </>
  );
}
