'use client'

import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  type Ref,
  memo,
  useCallback,
  useMemo,
} from 'react'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { Panel } from '#ui/panel'
import { Text } from '#ui/text'

import type { ComponentListSection } from './component-list-rows.js'

import { messages } from './component-list.lang.js'
import styles from './styles.module.css'

function useCategoryLabel(category: string) {
  const intl = useIntl()
  return category || intl.formatMessage(messages.otherCategory)
}

function offsetStyle(start: number, size: number) {
  return {
    '--section-start': `${start}px`,
    '--section-size': `${size}px`,
  } as CSSProperties
}

function keepInputFocus(e: MouseEvent) {
  e.preventDefault()
}

interface ComponentListGroupProps {
  id: string
  category: string
  start: number
  size: number
  children: ReactNode
}

/** The options of one category as a labelled group of the listbox. */
export function ComponentListGroup({
  id,
  category,
  start,
  size,
  children,
}: ComponentListGroupProps) {
  const label = useCategoryLabel(category)
  const style = useMemo(() => offsetStyle(start, size), [start, size])
  return (
    <div
      id={id}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an ARIA group inside a listbox; a fieldset groups form controls
      role="group"
      aria-label={label}
      className={styles['section']}
      style={style}
    >
      {children}
    </div>
  )
}

export interface ComponentListCategoryHeaderProps {
  section: ComponentListSection
  groupId: string
  start: number
  size: number
  onToggle: (category: string) => void
  ref?: Ref<HTMLDivElement>
}

/** Sticky, collapsible header of one category, layered above the listbox. */
export const ComponentListCategoryHeader = memo(
  function ComponentListCategoryHeader({
    section,
    groupId,
    start,
    size,
    onToggle,
    ref,
  }: ComponentListCategoryHeaderProps) {
    const label = useCategoryLabel(section.category)
    const style = useMemo(() => offsetStyle(start, size), [start, size])
    const triggerProps = useMemo(
      () => (section.collapsed ? undefined : { 'aria-controls': groupId }),
      [section.collapsed, groupId],
    )

    const handleOpenChange = useCallback(() => {
      onToggle(section.category)
    }, [section.category, onToggle])

    return (
      <Panel.Root
        collapsible
        open={!section.collapsed}
        onOpenChange={handleOpenChange}
        className={cx(
          styles['section'],
          styles['headerLane'],
          section.collapsed && styles['collapsed'],
        )}
        style={style}
      >
        <Panel.Header
          ref={ref}
          data-index={section.headerRow}
          className={styles['sectionHeader']}
          onMouseDown={keepInputFocus}
          title={label}
          triggerProps={triggerProps}
          suffix={
            <Text render={<span />} variant="secondary" size="sm">
              {section.count}
            </Text>
          }
        />
      </Panel.Root>
    )
  },
)
