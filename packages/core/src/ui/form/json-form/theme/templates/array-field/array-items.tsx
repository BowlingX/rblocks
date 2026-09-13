import {
  type MouseEvent,
  type ReactElement,
  type RefObject,
  useCallback,
  useState,
} from 'react'

import {
  DndContext,
  type DragEndEvent,
  type DragStartEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { useIntl } from 'react-intl'

import { messages } from '#ui/form/json-form/json-form.lang.js'

import { LazyArrayItemContext } from './lazy-item-context.js'
import { ArrayOrderableContext } from './orderable-context.js'
import { ArrayRemovalLockedContext } from './removal-lock-context.js'
import styles from './styles.module.css'
import {
  type ArrayVirtualizer,
  VirtualizedSortableItems,
} from './virtualized-items.js'

const POINTER_SENSOR_OPTIONS = {
  activationConstraint: { distance: 8 },
}

const KEYBOARD_SENSOR_OPTIONS = {
  coordinateGetter: sortableKeyboardCoordinates,
}

interface ReorderableItemProps {
  handleReorderItems: (
    event: MouseEvent<HTMLButtonElement> | null,
    index: number,
    newIndex: number,
  ) => void
}

interface ArrayItemsProps {
  items: ReactElement[]
  isUnion: boolean
  orderable: boolean
  removalLocked: boolean
  lazy: boolean
  virtualizerRef: RefObject<ArrayVirtualizer | null>
}

/** The array's rows: an empty hint, or virtualized items that can be dragged into a new order. */
export function ArrayItems({
  items,
  isUnion,
  orderable,
  removalLocked,
  lazy,
  virtualizerRef,
}: ArrayItemsProps) {
  const intl = useIntl()
  const [activeId, setActiveId] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, POINTER_SENSOR_OPTIONS),
    useSensor(KeyboardSensor, KEYBOARD_SENSOR_OPTIONS),
  )

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(String(event.active.id))
  }, [])

  const handleDragCancel = useCallback(() => {
    setActiveId(null)
  }, [])

  const handleDragEnd = useCallback(
    ({ active, over }: DragEndEvent) => {
      setActiveId(null)
      if (!over || active.id === over.id) return
      const oldIndex = items.findIndex((item) => item.key === active.id)
      const newIndex = items.findIndex((item) => item.key === over.id)
      if (oldIndex === -1 || newIndex === -1) return
      const item = items[oldIndex] as ReactElement<ReorderableItemProps>
      item.props.handleReorderItems(null, oldIndex, newIndex)
    },
    [items],
  )

  const sortableItems = (
    <VirtualizedSortableItems
      items={items}
      isUnion={isUnion}
      activeId={activeId}
      virtualizerRef={virtualizerRef}
    />
  )

  return (
    <ArrayRemovalLockedContext value={removalLocked}>
      <ArrayOrderableContext value={orderable}>
        <LazyArrayItemContext value={lazy}>
          {items.length === 0 ? (
            <div className={styles['emptyState']}>
              {intl.formatMessage(messages.noItems)}
            </div>
          ) : orderable ? (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragCancel={handleDragCancel}
              onDragEnd={handleDragEnd}
            >
              {sortableItems}
            </DndContext>
          ) : (
            sortableItems
          )}
        </LazyArrayItemContext>
      </ArrayOrderableContext>
    </ArrayRemovalLockedContext>
  )
}
