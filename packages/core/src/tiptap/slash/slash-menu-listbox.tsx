'use client'

import { type KeyboardEvent, memo, useCallback, useEffect, useRef } from 'react'

import type { BlockItem } from '#tiptap/block-catalog'

import { popupList } from '#ui/form/popup-surface.js'
import { menuItemSurface } from '#ui/menu'

import styles from './richtext-slash-menu.module.css'

interface SlashMenuOptionProps {
  item: BlockItem
  index: number
  optionId: string
  highlighted: boolean
  onHighlight: (index: number) => void
  onSelect: (item: BlockItem) => void
}

const SlashMenuOption = memo(function SlashMenuOption({
  item,
  index,
  optionId,
  highlighted,
  onHighlight,
  onSelect,
}: SlashMenuOptionProps) {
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
      data-slash-index={index}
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

/** Options under a heading; without a label they stand on their own. */
export interface SlashMenuSection {
  id: string
  label?: string
  items: readonly BlockItem[]
}

interface SlashMenuListboxProps {
  listboxId: string
  label: string
  emptyLabel: string
  sections: readonly SlashMenuSection[]
  /** Counted through all sections. */
  activeIndex: number
  active: boolean
  onHighlight: (index: number) => void
  onSelect: (item: BlockItem) => void
}

function withStarts(sections: readonly SlashMenuSection[]) {
  let next = 0
  return sections.map((section) => {
    const start = next
    next += section.items.length
    return { ...section, start }
  })
}

export function SlashMenuListbox({
  listboxId,
  label,
  emptyLabel,
  sections,
  activeIndex,
  active,
  onHighlight,
  onSelect,
}: SlashMenuListboxProps) {
  const listRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!active) return
    const list = listRef.current
    if (activeIndex === 0) list?.scrollTo({ top: 0 })
    list
      ?.querySelector(`[data-slash-index="${activeIndex}"]`)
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
              <SlashMenuOption
                key={item.kind}
                item={item}
                index={index}
                optionId={`${listboxId}-${index}`}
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
