'use client'

import React, {
  type ComponentProps,
  type DragEvent,
  memo,
  useCallback,
  useMemo,
} from 'react'

import { Autocomplete } from '@base-ui/react/autocomplete'

import { ComponentPreview } from '#ui/component-preview'
import { DRAG_TYPE_CREATE, createDragPreview } from '#ui/dnd-constants'

import type { ComponentListEntry } from './preview-props.js'

import styles from './styles.module.css'

interface WithPreventBaseUI {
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

      const handlePreventBaseUI = useCallback((e: WithPreventBaseUI) => {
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

      const itemStyle = useMemo(
        () =>
          ({ '--virtual-start': `${virtualStart}px` }) as React.CSSProperties,
        [virtualStart],
      )

      return (
        <Autocomplete.Item
          ref={ref}
          value={entry}
          index={index}
          data-index={index}
          className={styles['itemOuter']}
          style={itemStyle}
          onPointerDownCapture={handlePreventBaseUI}
          onMouseDown={handlePreventBaseUI}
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
