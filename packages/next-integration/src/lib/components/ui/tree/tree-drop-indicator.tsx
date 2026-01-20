'use client';

import styles from './styles.module.css';
import type { DropIndicatorState } from './use-tree-dnd';

interface TreeDropIndicatorProps {
  indicator: DropIndicatorState;
}

const INDENT_PER_LEVEL = 16;
const ITEM_HEIGHT = 32;

export function TreeDropIndicator({ indicator }: TreeDropIndicatorProps) {
  const { position, y, depth, targetId } = indicator;
  const indentWidth = depth * INDENT_PER_LEVEL;

  if (position === 'inside') {
    // Show a border around the target item
    return (
      <div
        className={styles.dropIndicatorInside}
        style={{
          top: y,
          height: ITEM_HEIGHT,
          left: indentWidth,
        }}
        data-target={targetId}
      />
    );
  }

  // Show a line above or below the target
  return (
    <div
      className={styles.dropIndicator}
      style={{
        top: y - 1, // Center the 2px line on the boundary
        left: indentWidth,
      }}
      data-position={position}
      data-target={targetId}
    />
  );
}
