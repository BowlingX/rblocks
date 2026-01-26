import { memo } from 'react';
import type { DropTarget } from '../store';
import styles from './drop-indicator.module.css';

// =============================================================================
// DROP INDICATOR
// =============================================================================

interface DropIndicatorProps {
  target: DropTarget;
}

export const DropIndicator = memo(function DropIndicator({
  target,
}: DropIndicatorProps) {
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
      className={styles.root}
      style={{
        top,
        left,
        width,
        height,
        background,
        border,
      }}
    />
  );
});
