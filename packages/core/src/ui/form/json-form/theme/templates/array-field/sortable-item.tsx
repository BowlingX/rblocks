import { type ReactNode, useMemo } from 'react'

import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import { useIntl } from 'react-intl'

import { messages } from '#ui/form/json-form/json-form.lang.js'
import { IconButton } from '#ui/icon-button'

import styles from './styles.module.css'

interface SortableItemProps {
  id: string
  orderable?: boolean
  children: ReactNode
  actions?: ReactNode
}

export function SortableItem({
  id,
  orderable = true,
  children,
  actions,
}: SortableItemProps) {
  const intl = useIntl()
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
    disabled: !orderable,
  })

  const style = useMemo(
    () => ({
      transform: CSS.Transform.toString(transform),
      transition,
    }),
    [transform, transition],
  )

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={styles['item']}
      data-dragging={isDragging || undefined}
      data-over={isOver || undefined}
    >
      {orderable ? (
        <IconButton
          ref={setActivatorNodeRef}
          type="button"
          variant="muted"
          className={styles['dragHandle']}
          {...attributes}
          {...listeners}
          aria-label={intl.formatMessage(messages.dragToReorder)}
        >
          <GripVertical />
        </IconButton>
      ) : null}
      <div className={styles['itemContent']}>{children}</div>
      <div className={styles['itemActions']}>{actions}</div>
    </div>
  )
}
