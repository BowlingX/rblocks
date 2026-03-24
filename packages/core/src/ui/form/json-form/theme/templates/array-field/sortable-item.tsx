import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import type { ReactNode } from 'react'
import { IconButton } from '#ui/icon-button'
import styles from './styles.module.css'

interface SortableItemProps {
  id: string
  disabled?: boolean
  children: ReactNode
  actions?: ReactNode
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
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={styles['item']}
      data-dragging={isDragging || undefined}
      data-over={isOver || undefined}
    >
      <div className={styles['itemContent']}>{children}</div>
      <div className={styles['itemActions']}>
        {actions}
        <IconButton
          ref={setActivatorNodeRef}
          type="button"
          className={styles['dragHandle']}
          disabled={disabled}
          {...attributes}
          {...listeners}
          aria-label="Drag to reorder"
        >
          <GripVertical />
        </IconButton>
      </div>
    </div>
  )
}
