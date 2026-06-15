'use client'

import { cx } from 'cva'

import {
  ToggleButton,
  type ToggleButtonProps,
} from '#ui/toggle-button/toggle-button.jsx'

import styles from './styles.module.css'

export function Item({ className, ...props }: ToggleButtonProps) {
  return <ToggleButton className={cx(styles['item'], className)} {...props} />
}
