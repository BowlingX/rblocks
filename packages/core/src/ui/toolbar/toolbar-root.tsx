'use client'

import type { ComponentProps } from 'react'

import { Toolbar as BaseToolbar } from '@base-ui/react/toolbar'
import { cx } from 'cva'

import styles from './styles.module.css'

export interface ToolbarRootProps extends ComponentProps<
  typeof BaseToolbar.Root
> {}

export function Root({ className, ...props }: ToolbarRootProps) {
  return (
    <BaseToolbar.Root className={cx(styles['root'], className)} {...props} />
  )
}
