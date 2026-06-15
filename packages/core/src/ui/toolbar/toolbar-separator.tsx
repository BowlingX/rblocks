'use client'

import type { ComponentProps } from 'react'

import { Toolbar as BaseToolbar } from '@base-ui/react/toolbar'
import { cx } from 'cva'

import styles from './styles.module.css'

export interface ToolbarSeparatorProps extends ComponentProps<
  typeof BaseToolbar.Separator
> {}

export function Separator({ className, ...props }: ToolbarSeparatorProps) {
  return (
    <BaseToolbar.Separator
      className={cx(styles['separator'], className)}
      {...props}
    />
  )
}
