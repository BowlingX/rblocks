'use client'

import {
  type CSSProperties,
  type DragEvent,
  type MouseEvent,
  type Ref,
  memo,
  use,
  useCallback,
  useMemo,
} from 'react'

import { Autocomplete } from '@base-ui/react/autocomplete'

import { ComponentPreview } from '#ui/component-preview'
import { DRAG_TYPE_CREATE, useLabelDragImage } from '#ui/dnd-constants'

import type { ComponentListEntry } from './preview-props.js'

import { ComponentListItemContext } from './component-list-context.js'
import styles from './styles.module.css'

interface WithPreventBaseUI {
  preventBaseUIHandler?: () => void
}

interface ComponentListItemProps {
  entry: ComponentListEntry
  index: number
  rowIndex: number
  /** The last item of its category, or of the list. */
  sectionEnd?: boolean
  totalCount: number
  virtualStart: number
  ref?: Ref<HTMLDivElement>
}

export const ComponentListItem = memo(function ComponentListItem({
  entry,
  index,
  rowIndex,
  sectionEnd,
  totalCount,
  virtualStart,
  ref,
}: ComponentListItemProps) {
  const {
    viewportWidth,
    colorScheme,
    onDragStart,
    onDragEnd,
    onSelectType,
    isTypeSelectable,
  } = use(ComponentListItemContext)
  const label = entry.displayLabel || entry.type
  const selectable = isTypeSelectable?.(entry.type) ?? true
  const unavailable = onSelectType != null && !selectable

  const handlePreventBaseUI = useCallback((e: WithPreventBaseUI) => {
    e.preventBaseUIHandler?.()
  }, [])

  const handleClick = useCallback(
    (e: MouseEvent & WithPreventBaseUI) => {
      e.preventBaseUIHandler?.()
      if (selectable) onSelectType?.(entry.type)
    },
    [entry.type, onSelectType, selectable],
  )

  const setLabelDragImage = useLabelDragImage()

  const handleDragStart = useCallback(
    (e: DragEvent) => {
      e.dataTransfer.setData(DRAG_TYPE_CREATE, entry.type)
      e.dataTransfer.setData('text/plain', entry.type)
      e.dataTransfer.effectAllowed = 'copyMove'
      setLabelDragImage(e.dataTransfer, label)
      onDragStart?.(entry.type)
    },
    [entry.type, label, onDragStart, setLabelDragImage],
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
      data-index={rowIndex}
      data-section-end={sectionEnd || undefined}
      data-unavailable={unavailable || undefined}
      aria-disabled={unavailable || undefined}
      className={styles['itemOuter']}
      style={itemStyle}
      onPointerDownCapture={handlePreventBaseUI}
      onMouseDown={handlePreventBaseUI}
      onMouseUp={handlePreventBaseUI}
      onClick={handleClick}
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
