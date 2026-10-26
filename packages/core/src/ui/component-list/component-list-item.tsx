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

const preventBaseUI = (e: WithPreventBaseUI) => e.preventBaseUIHandler?.()

function useItemHandlers(type: string, label: string) {
  const { onDragStart, onDragEnd, onSelectType, isTypeSelectable } = use(
    ComponentListItemContext,
  )
  const selectable = isTypeSelectable?.(type) ?? true
  const setLabelDragImage = useLabelDragImage()

  const handleClick = useCallback(
    (e: MouseEvent & WithPreventBaseUI) => {
      preventBaseUI(e)
      if (selectable) onSelectType?.(type)
    },
    [type, onSelectType, selectable],
  )

  const handleDragStart = useCallback(
    (e: DragEvent) => {
      e.dataTransfer.setData(DRAG_TYPE_CREATE, type)
      e.dataTransfer.setData('text/plain', type)
      e.dataTransfer.effectAllowed = 'copyMove'
      setLabelDragImage(e.dataTransfer, label)
      onDragStart?.(type)
    },
    [type, label, onDragStart, setLabelDragImage],
  )

  const unavailable = onSelectType != null && !selectable
  return { unavailable, handleClick, handleDragStart, onDragEnd }
}

export const ComponentListItem = memo(function ComponentListItem({
  entry,
  ref,
  ...item
}: ComponentListItemProps) {
  const { viewportWidth, viewportHeight, colorScheme } = use(
    ComponentListItemContext,
  )
  const label = entry.displayLabel || entry.type
  const { unavailable, handleClick, handleDragStart, onDragEnd } =
    useItemHandlers(entry.type, label)

  const itemStyle = useMemo(
    () => ({ '--virtual-start': `${item.virtualStart}px` }) as CSSProperties,
    [item.virtualStart],
  )

  return (
    <Autocomplete.Item
      ref={ref}
      value={entry}
      index={item.index}
      data-index={item.rowIndex}
      data-section-end={item.sectionEnd || undefined}
      data-unavailable={unavailable || undefined}
      aria-disabled={unavailable || undefined}
      className={styles['itemOuter']}
      style={itemStyle}
      onPointerDownCapture={preventBaseUI}
      onMouseDown={preventBaseUI}
      onMouseUp={preventBaseUI}
      onClick={handleClick}
      draggable
      onDragStart={handleDragStart}
      onDragEnd={onDragEnd}
      aria-setsize={item.totalCount}
      aria-posinset={item.index + 1}
    >
      <div className={styles['item']}>
        <ComponentPreview
          component={entry.component}
          data={entry.data}
          viewportWidth={viewportWidth}
          viewportHeight={viewportHeight}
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
