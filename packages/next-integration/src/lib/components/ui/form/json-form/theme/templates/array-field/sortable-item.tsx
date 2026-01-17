import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { DotsGrid } from '@untitledui/icons/DotsGrid';
import clsx from 'clsx';
import type { ReactNode } from 'react';
import styles from './styles.module.css';

interface SortableItemProps {
  id: string;
  disabled?: boolean;
  children: ReactNode;
  actions?: ReactNode;
}

export function SortableItem({
  id,
  disabled,
  children,
  actions,
}: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
  } = useSortable({
    id,
    disabled,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={clsx(styles.item)}
      data-dragging={isDragging || undefined}
      data-over={isOver || undefined}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        className={styles.dragHandle}
        data-disabled={disabled || undefined}
        {...attributes}
        {...listeners}
        aria-label="Drag to reorder"
      >
        <DotsGrid className={styles.dragHandleIcon} />
      </button>
      <div className={styles.itemContent}>{children}</div>
      {actions && <div className={styles.itemActions}>{actions}</div>}
    </div>
  );
}
