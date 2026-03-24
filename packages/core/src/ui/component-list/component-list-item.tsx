'use client'

import { Autocomplete } from '@base-ui/react/autocomplete'
import React, {
  type ComponentProps,
  type DragEvent,
  type PointerEvent,
  memo,
  useCallback,
} from 'react'
import { ComponentPreview } from '#ui/component-preview'
import { createDragPreview, DRAG_TYPE_CREATE } from '#ui/dnd-constants'
import type { ComponentListEntry } from './preview-props'
import styles from './styles.module.css'

interface BaseUIPointerEvent extends PointerEvent {
  preventBaseUIHandler?: () => void
}

export interface ComponentListItemProps extends Pick<
  ComponentProps<typeof ComponentPreview>,
  'viewportWidth' | 'colorScheme'
> {
  entry: ComponentListEntry
  index: number
  totalCount: number
  onDragStart?: () => void
  virtualStart: number
}

export const ComponentListItem = memo(
  React.forwardRef<HTMLDivElement, ComponentListItemProps>(
    function ComponentListItem(
      {
        entry,
        index,
        totalCount,
        viewportWidth,
        colorScheme,
        onDragStart,
        virtualStart,
      },
      ref,
    ) {
      const label = entry.displayLabel || entry.type

      const handlePointerDownCapture = useCallback((e: BaseUIPointerEvent) => {
        e.preventBaseUIHandler?.()
      }, [])

      const handleDragStart = useCallback(
        (e: DragEvent) => {
          e.dataTransfer.setData(DRAG_TYPE_CREATE, entry.type)
          e.dataTransfer.setData('text/plain', entry.type)
          e.dataTransfer.effectAllowed = 'copyMove'

          const preview = createDragPreview(label)
          e.dataTransfer.setDragImage(preview, 0, 0)
          requestAnimationFrame(() => preview.remove())

          onDragStart?.()
        },
        [entry.type, label, onDragStart],
      )

      return (
        <Autocomplete.Item
          ref={ref}
          value={entry}
          index={index}
          data-index={index}
          className={styles['itemOuter']}
          style={
            { '--virtual-start': `${virtualStart}px` } as React.CSSProperties
          }
          onPointerDownCapture={handlePointerDownCapture}
          draggable
          onDragStart={handleDragStart}
          aria-setsize={totalCount}
          aria-posinset={index + 1}
        >
          <div className={styles['item']}>
            <ComponentPreview
              component={entry.component}
              data={entry.data}
              viewportWidth={viewportWidth}
              colorScheme={colorScheme}
              className={styles['preview']}
            />
            <div className={styles['tag']}>
              {entry.treeIcon && (
                <span className={styles['tagIcon']}>{entry.treeIcon}</span>
              )}
              <span className={styles['tagText']}>{label}</span>
            </div>
          </div>
        </Autocomplete.Item>
      )
    },
  ),
)
