import {
  type MouseEvent,
  type ReactElement,
  type RefObject,
  useCallback,
  useMemo,
} from 'react'

import { DndContext } from '@dnd-kit/core'
import { useIntl } from 'react-intl'

import { useSortableDrag } from '#ui/dnd-constants'
import { messages } from '#ui/form/json-form/json-form.lang.js'

import { LazyArrayItemContext } from './lazy-item-context.js'
import { ArrayOrderableContext } from './orderable-context.js'
import { ArrayRemovalLockedContext } from './removal-lock-context.js'
import styles from './styles.module.css'
import {
  type ArrayVirtualizer,
  VirtualizedSortableItems,
} from './virtualized-items.js'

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
  const keys = useMemo(() => items.map((item) => String(item.key)), [items])
  const reorder = useCallback(
    (from: number, to: number) => {
      const item = items[from] as ReactElement<ReorderableItemProps>
      item.props.handleReorderItems(null, from, to)
    },
    [items],
  )
  const { activeId, dndProps } = useSortableDrag(keys, reorder)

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
            <DndContext {...dndProps}>{sortableItems}</DndContext>
          ) : (
            sortableItems
          )}
        </LazyArrayItemContext>
      </ArrayOrderableContext>
    </ArrayRemovalLockedContext>
  )
}
