'use client'

import type { ComponentProps } from 'react'

import { Toolbar as BaseToolbar } from '@base-ui/react/toolbar'
import { cx } from 'cva'

import styles from './styles.module.css'

export interface ToolbarGroupProps extends ComponentProps<
  typeof BaseToolbar.Group
> {}

export function Group({ className, ...props }: ToolbarGroupProps) {
  return (
    <BaseToolbar.Group className={cx(styles['group'], className)} {...props} />
  )
}
