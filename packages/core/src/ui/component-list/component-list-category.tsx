'use client'

import {
  type CSSProperties,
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
import { keepFocus } from '#utils/keep-focus.js'

import type { ComponentListSection } from './component-list-rows.js'
import type { SectionMotionRole } from './use-section-motion.js'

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

interface ComponentListGroupProps {
  id: string
  category: string
  start: number
  size: number
  motion?: SectionMotionRole | undefined
  children: ReactNode
}

/** The options of one category as a labelled group of the listbox. */
export function ComponentListGroup({
  id,
  category,
  start,
  size,
  motion,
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
      data-motion={motion}
    >
      {children}
    </div>
  )
}

export interface ComponentListCategoryHeaderProps {
  section: ComponentListSection
  /** Already true while the section animates closed */
  collapsed: boolean
  groupId: string
  start: number
  size: number
  motion?: SectionMotionRole | undefined
  onToggle: (category: string) => void
  ref?: Ref<HTMLDivElement>
}

/** Sticky, collapsible header of one category, layered above the listbox. */
export const ComponentListCategoryHeader = memo(
  function ComponentListCategoryHeader({
    section,
    collapsed,
    groupId,
    start,
    size,
    motion,
    onToggle,
    ref,
  }: ComponentListCategoryHeaderProps) {
    const label = useCategoryLabel(section.category)
    const style = useMemo(() => offsetStyle(start, size), [start, size])
    const triggerProps = useMemo(
      () => (collapsed ? undefined : { 'aria-controls': groupId }),
      [collapsed, groupId],
    )

    const handleOpenChange = useCallback(() => {
      onToggle(section.category)
    }, [section.category, onToggle])

    return (
      <Panel.Root
        collapsible
        open={!collapsed}
        onOpenChange={handleOpenChange}
        className={cx(
          styles['section'],
          styles['headerLane'],
          collapsed && styles['collapsed'],
        )}
        style={style}
        data-motion={motion}
      >
        <Panel.Header
          ref={ref}
          data-index={section.headerRow}
          className={styles['sectionHeader']}
          onMouseDown={keepFocus}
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
