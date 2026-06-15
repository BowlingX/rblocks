'use client'

import {
  type ComponentProps,
  type CSSProperties,
  type DragEvent,
  type Ref,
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
  onDragStart?: (type: string) => void
  onDragEnd?: () => void
  virtualStart: number
  ref?: Ref<HTMLDivElement>
}

export const ComponentListItem = memo(function ComponentListItem({
  entry,
  index,
  totalCount,
  viewportWidth,
  colorScheme,
  onDragStart,
  onDragEnd,
  virtualStart,
  ref,
}: ComponentListItemProps) {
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

      onDragStart?.(entry.type)
    },
    [entry.type, label, onDragStart],
  )

  const itemStyle = useMemo(
    () => ({ '--virtual-start': `${virtualStart}px` }) as CSSProperties,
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
      onDragEnd={onDragEnd}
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
})
