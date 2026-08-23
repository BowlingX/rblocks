'use client'

import { type PropsWithChildren, useCallback } from 'react'

import { cx } from 'cva'
import { Check } from 'lucide-react'
import { useIntl } from 'react-intl'

import { fieldSurface, fieldText } from '#ui/form/field-surface.js'
import { Menu } from '#ui/menu'
import { VisuallyHidden } from '#ui/visually-hidden'

import { messages } from './preview.lang.js'
import styles from './styles.module.css'

export function menuTriggerClassName(className?: string) {
  return cx(fieldSurface(), fieldText(), styles['deviceTrigger'], className)
}

export interface CheckableMenuItemProps extends PropsWithChildren {
  value: string
  active: boolean
  onSelect: (value: string) => void
}

/** Menu item with a leading check mark reflecting the current selection. */
export function CheckableMenuItem({
  value,
  active,
  onSelect,
  children,
}: CheckableMenuItemProps) {
  const intl = useIntl()
  const handleClick = useCallback(() => {
    onSelect(value)
  }, [onSelect, value])

  return (
    <Menu.Item onClick={handleClick}>
      <span className={styles['checkableItem']}>
        <Check
          aria-hidden
          className={cx(styles['checkIcon'], !active && styles['checkHidden'])}
        />
        {active && (
          <VisuallyHidden>
            {intl.formatMessage(messages.selected)}
          </VisuallyHidden>
        )}
        {children}
      </span>
    </Menu.Item>
  )
}
