import type { DropTarget, OverlayRect } from './editor-store';

// =============================================================================
// SELECTION OVERLAY
// =============================================================================

interface SelectionOverlayProps {
  rect: OverlayRect;
  color: string;
  label?: string;
  isDragging?: boolean;
  showToolbar?: boolean;
  onSelectParent?: () => void;
  isDotted?: boolean;
}

export function SelectionOverlay({
  rect,
  color,
  label,
  isDragging,
  showToolbar = false,
  onSelectParent,
  isDotted = false,
}: SelectionOverlayProps) {
  return (
    <div
      style={{
        position: 'fixed',
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        outline: isDotted ? `2px dotted ${color}` : `2px solid ${color}`,
        pointerEvents: 'none',
        boxSizing: 'border-box',
        opacity: isDragging ? 0.5 : isDotted ? 0.6 : 1,
        zIndex: isDotted ? 1000 : 1001,
      }}
    >
      {label && (
        <span
          style={{
            position: 'absolute',
            top: -20,
            left: 0,
            background: color,
            color: 'white',
            fontSize: '11px',
            padding: '2px 6px',
            borderRadius: '3px',
            whiteSpace: 'nowrap',
          }}
        >
          {label}
        </span>
      )}

      {/* Toolbar - always render but hide visually during drag to keep DOM stable */}
      {showToolbar && (
        <div
          style={{
            position: 'absolute',
            top: -32,
            right: 0,
            display: 'flex',
            gap: '4px',
            pointerEvents: 'auto',
            opacity: isDragging ? 0 : 1,
          }}
        >
          {/* Select Parent Button */}
          {onSelectParent && (
            <button
              type="button"
              onClick={onSelectParent}
              style={{
                background: color,
                color: 'white',
                border: 'none',
                borderRadius: '3px',
                padding: '4px 8px',
                fontSize: '11px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
              title="Select parent node"
            >
              <svg
                width="12"
                height="12"
                viewBox="0 0 12 12"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <title>Button</title>
                <path d="M6 9 L6 3 M3 6 L6 3 L9 6" />
              </svg>
              Parent
            </button>
          )}

          {/* Drag Handle */}
          <div
            draggable
            data-toolbar-drag-handle="true"
            style={{
              background: color,
              color: 'white',
              border: 'none',
              borderRadius: '3px',
              padding: '4px 8px',
              fontSize: '11px',
              cursor: 'grab',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
            }}
            title="Drag node"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
              <title>Drag</title>
              <circle cx="3" cy="3" r="1.5" />
              <circle cx="9" cy="3" r="1.5" />
              <circle cx="3" cy="6" r="1.5" />
              <circle cx="9" cy="6" r="1.5" />
              <circle cx="3" cy="9" r="1.5" />
              <circle cx="9" cy="9" r="1.5" />
            </svg>
            Drag
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// DROP INDICATOR
// =============================================================================

interface DropIndicatorProps {
  target: DropTarget;
}

export function DropIndicator({ target }: DropIndicatorProps) {
  const { rect, position, direction } = target;
  const lineThickness = 4;

  let top: number;
  let left: number;
  let width: number;
  let height: number;
  let background = '#3b82f6';
  let border: string | undefined;

  if (position === 'inside') {
    top = rect.top;
    left = rect.left;
    width = rect.width;
    height = rect.height;
    background = 'rgba(59, 130, 246, 0.1)';
    border = '2px dashed #3b82f6';
  } else if (direction === 'horizontal') {
    top = rect.top;
    left =
      position === 'before'
        ? rect.left - lineThickness / 2
        : rect.left + rect.width - lineThickness / 2;
    width = lineThickness;
    height = rect.height;
  } else {
    top =
      position === 'before'
        ? rect.top - lineThickness / 2
        : rect.top + rect.height - lineThickness / 2;
    left = rect.left;
    width = rect.width;
    height = lineThickness;
  }

  return (
    <div
      style={{
        position: 'fixed',
        top,
        left,
        width,
        height,
        background,
        border,
        borderRadius: '4px',
        pointerEvents: 'none',
        boxSizing: 'border-box',
        zIndex: 1001,
      }}
    />
  );
}
