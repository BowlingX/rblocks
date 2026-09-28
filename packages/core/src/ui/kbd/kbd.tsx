'use client'

import type { ComponentProps } from 'react'

import { cx } from 'cva'

import { Text } from '#ui/text'

import styles from './styles.module.css'

/** A single key cap, e.g. `⌘`, `Esc` or `Z`. */
export function Kbd({ className, children, ...rest }: ComponentProps<'kbd'>) {
  return (
    <Text
      variant="body"
      size="sm"
      leading="tight"
      className={cx(styles['kbd'], className)}
      render={<kbd {...rest} />}
    >
      {children}
    </Text>
  )
}

/** Lines up the key caps of one combination, e.g. `⌘ ⇧ Z`. */
export function KbdGroup({ className, ...rest }: ComponentProps<'kbd'>) {
  return <kbd className={cx(styles['group'], className)} {...rest} />
}
