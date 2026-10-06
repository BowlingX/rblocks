'use client'

import { type PropsWithChildren, useCallback } from 'react'

import { cx } from 'cva'
import { Check } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Menu } from '#ui/menu'
import { VisuallyHidden } from '#ui/visually-hidden'

import { messages } from './preview.lang.js'
import styles from './styles.module.css'

export interface CheckableMenuItemProps extends PropsWithChildren {
  value: string
  active: boolean
  disabled?: boolean
  onSelect: (value: string) => void
}

/** Menu item with a leading check mark reflecting the current selection. */
export function CheckableMenuItem({
  value,
  active,
  disabled,
  onSelect,
  children,
}: CheckableMenuItemProps) {
  const intl = useIntl()
  const handleClick = useCallback(() => {
    onSelect(value)
  }, [onSelect, value])

  return (
    <Menu.Item onClick={handleClick} disabled={disabled}>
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
