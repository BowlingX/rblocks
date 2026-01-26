import { memo } from 'react';
import type { OverlayRect } from '../store';
import styles from './selection-overlay.module.css';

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

export const SelectionOverlay = memo(function SelectionOverlay({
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
      className={styles.root}
      style={{
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        outline: isDotted ? `2px dotted ${color}` : `2px solid ${color}`,
        opacity: isDragging ? 0.5 : isDotted ? 0.6 : 1,
        zIndex: isDotted ? 1000 : 1001,
      }}
    >
      {label && (
        <span className={styles.label} style={{ background: color }}>
          {label}
        </span>
      )}

      {/* Toolbar - always render but hide visually during drag to keep DOM stable */}
      {showToolbar && (
        <div className={styles.toolbar} style={{ opacity: isDragging ? 0 : 1 }}>
          {/* Select Parent Button */}
          {onSelectParent && (
            <button
              type="button"
              onClick={onSelectParent}
              className={styles.toolbarButton}
              style={{ background: color }}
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
            className={styles.dragHandle}
            style={{ background: color }}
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
});
