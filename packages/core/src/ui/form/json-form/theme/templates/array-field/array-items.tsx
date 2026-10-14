import {
  type MouseEvent,
  type ReactElement,
  type RefObject,
  useCallback,
  useMemo,
} from 'react'

import { DndContext } from '@dnd-kit/core'

import { useSortableDrag } from '#ui/dnd-constants'
import { NoItems } from '#ui/form/json-form/theme/templates/no-items.jsx'

import { LazyArrayItemContext } from './lazy-item-context.js'
import { ArrayOrderableContext } from './orderable-context.js'
import { ArrayRemovalLockedContext } from './removal-lock-context.js'
import { restrictToList } from './restrict-to-list.js'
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

const LIST_MODIFIERS = [restrictToList]

/** The array's rows: an empty hint, or virtualized items that can be dragged into a new order. */
export function ArrayItems({
  items,
  isUnion,
  orderable,
  removalLocked,
  lazy,
  virtualizerRef,
}: ArrayItemsProps) {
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
            <NoItems className={styles['noItems']} />
          ) : orderable ? (
            <DndContext {...dndProps} modifiers={LIST_MODIFIERS}>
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
