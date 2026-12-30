'use client'

import { type KeyboardEvent, memo, useCallback, useEffect, useRef } from 'react'

import { popupList } from '#ui/form/popup-surface.js'
import { menuItemSurface } from '#ui/menu'
import { keepFocus } from '#utils/keep-focus.js'

import type { BlockItem, BlockSection } from './block-items.js'

import styles from './block-listbox.module.css'
import { blockOptionId } from './use-block-options.js'

interface BlockOptionProps {
  item: BlockItem
  index: number
  optionId: string
  highlighted: boolean
  onHighlight: (index: number) => void
  onSelect: (item: BlockItem) => void
}

const BlockOption = memo(function BlockOption({
  item,
  index,
  optionId,
  highlighted,
  onHighlight,
  onSelect,
}: BlockOptionProps) {
  const handlePointerMove = useCallback(
    () => onHighlight(index),
    [onHighlight, index],
  )
  const handleClick = useCallback(() => onSelect(item), [onSelect, item])
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Enter') onSelect(item)
    },
    [onSelect, item],
  )

  return (
    <div
      id={optionId}
      // oxlint-disable-next-line jsx_a11y/prefer-tag-over-role
      role="option"
      tabIndex={highlighted ? 0 : -1}
      aria-selected={highlighted}
      data-block-index={index}
      data-highlighted={highlighted ? '' : undefined}
      className={menuItemSurface()}
      onPointerMove={handlePointerMove}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <span className={styles['itemContent']}>
        {item.icon}
        {item.label}
      </span>
      {item.markdown && (
        <span aria-hidden className={styles['markdown']}>
          {item.markdown}
        </span>
      )}
    </div>
  )
})

interface BlockListboxProps {
  listboxId: string
  label: string
  emptyLabel: string
  sections: readonly BlockSection[]
  /** Counted through all sections. */
  activeIndex: number
  active: boolean
  onHighlight: (index: number) => void
  onSelect: (item: BlockItem) => void
}

function withStarts(sections: readonly BlockSection[]) {
  let next = 0
  return sections.map((section) => {
    const start = next
    next += section.items.length
    return { ...section, start }
  })
}

/** The blocks to choose from; the keys belong to whoever has the focus. */
export function BlockListbox({
  listboxId,
  label,
  emptyLabel,
  sections,
  activeIndex,
  active,
  onHighlight,
  onSelect,
}: BlockListboxProps) {
  const listRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!active) return
    const list = listRef.current
    if (activeIndex === 0) list?.scrollTo({ top: 0 })
    list
      ?.querySelector(`[data-block-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [active, activeIndex])

  return (
    <div
      ref={listRef}
      id={listboxId}
      // oxlint-disable-next-line jsx_a11y/prefer-tag-over-role
      role="listbox"
      tabIndex={-1}
      aria-label={label}
      className={popupList()}
      onMouseDown={keepFocus}
    >
      {withStarts(sections).map((section) => (
        // oxlint-disable-next-line jsx_a11y/prefer-tag-over-role
        <div key={section.id} role="group" aria-label={section.label}>
          {section.label && (
            <div aria-hidden className={styles['groupLabel']}>
              {section.label}
            </div>
          )}
          {section.items.map((item, offset) => {
            const index = section.start + offset
            return (
              <BlockOption
                key={item.kind}
                item={item}
                index={index}
                optionId={blockOptionId(listboxId, index)}
                highlighted={index === activeIndex}
                onHighlight={onHighlight}
                onSelect={onSelect}
              />
            )
          })}
        </div>
      ))}
      {sections.length === 0 && (
        <div className={styles['empty']}>{emptyLabel}</div>
      )}
    </div>
  )
}
