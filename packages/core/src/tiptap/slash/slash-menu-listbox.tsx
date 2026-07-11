'use client'

import { type MouseEvent, memo, useCallback, useEffect, useRef } from 'react'

import { popupSurface } from '#ui/form/popup-surface.js'
import { menuItemSurface } from '#ui/menu'

import type { SlashCommand } from './slash-commands.js'

import styles from './richtext-slash-menu.module.css'

interface SlashMenuOptionProps {
  command: SlashCommand
  index: number
  optionId: string
  highlighted: boolean
  onHighlight: (index: number) => void
  onSelect: (command: SlashCommand) => void
}

const SlashMenuOption = memo(function SlashMenuOption({
  command,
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
  const handleClick = useCallback(() => onSelect(command), [onSelect, command])

  return (
    // oxlint-disable-next-line jsx_a11y/click-events-have-key-events
    <div
      id={optionId}
      // oxlint-disable-next-line jsx_a11y/prefer-tag-over-role
      role="option"
      tabIndex={-1}
      aria-selected={highlighted}
      data-slash-index={index}
      data-highlighted={highlighted ? '' : undefined}
      className={menuItemSurface()}
      onPointerMove={handlePointerMove}
      onClick={handleClick}
    >
      <span className={styles['itemContent']}>
        {command.icon}
        {command.label}
      </span>
    </div>
  )
})

interface SlashMenuListboxProps {
  listboxId: string
  label: string
  emptyLabel: string
  commands: readonly SlashCommand[]
  activeIndex: number
  active: boolean
  onHighlight: (index: number) => void
  onSelect: (command: SlashCommand) => void
}

export function SlashMenuListbox({
  listboxId,
  label,
  emptyLabel,
  commands,
  activeIndex,
  active,
  onHighlight,
  onSelect,
}: SlashMenuListboxProps) {
  const listRef = useRef<HTMLDivElement | null>(null)

  const preventFocusSteal = useCallback((event: MouseEvent) => {
    event.preventDefault()
  }, [])

  useEffect(() => {
    if (!active) return
    listRef.current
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
      className={popupSurface({ class: styles['popup'] })}
      onMouseDown={preventFocusSteal}
    >
      {commands.map((command, index) => (
        <SlashMenuOption
          key={command.id}
          command={command}
          index={index}
          optionId={`${listboxId}-${index}`}
          highlighted={index === activeIndex}
          onHighlight={onHighlight}
          onSelect={onSelect}
        />
      ))}
      {commands.length === 0 && (
        <div className={styles['empty']}>{emptyLabel}</div>
      )}
    </div>
  )
}
