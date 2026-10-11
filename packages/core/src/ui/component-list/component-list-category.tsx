'use client'

import {
  type CSSProperties,
  type MouseEvent,
  type Ref,
  memo,
  useCallback,
  useMemo,
} from 'react'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { Panel } from '#ui/panel'
import { Text } from '#ui/text'

import { messages } from './component-list.lang.js'
import styles from './styles.module.css'

export interface ComponentListCategoryProps {
  category: string
  count: number
  collapsed: boolean
  stuck: boolean
  rowIndex: number
  virtualStart: number
  onToggle: (category: string) => void
  ref?: Ref<HTMLDivElement>
}

function keepInputFocus(e: MouseEvent) {
  e.preventDefault()
}

export const ComponentListCategory = memo(function ComponentListCategory({
  category,
  count,
  collapsed,
  stuck,
  rowIndex,
  virtualStart,
  onToggle,
  ref,
}: ComponentListCategoryProps) {
  const intl = useIntl()
  const label = category || intl.formatMessage(messages.otherCategory)

  const handleOpenChange = useCallback(() => {
    onToggle(category)
  }, [category, onToggle])

  const style = useMemo(
    () => ({ '--virtual-start': `${virtualStart}px` }) as CSSProperties,
    [virtualStart],
  )

  return (
    <div
      ref={ref}
      data-index={rowIndex}
      className={cx(styles['categoryOuter'], stuck && styles['categoryStuck'])}
      style={style}
      role="presentation"
      onMouseDown={keepInputFocus}
    >
      <Panel.Root collapsible open={!collapsed} onOpenChange={handleOpenChange}>
        <Panel.Header
          title={label}
          suffix={
            <Text render={<span />} variant="secondary" size="sm">
              {count}
            </Text>
          }
        />
      </Panel.Root>
    </div>
  )
})
