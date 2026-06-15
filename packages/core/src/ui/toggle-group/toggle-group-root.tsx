'use client'

import type { ComponentProps } from 'react'

import { ToggleGroup as BaseToggleGroup } from '@base-ui/react/toggle-group'
import { cx } from 'cva'

import styles from './styles.module.css'

export interface ToggleGroupProps extends Omit<
  ComponentProps<typeof BaseToggleGroup>,
  'className'
> {
  /** Additional class name */
  className?: string
}

export function Root({ className, children, ...props }: ToggleGroupProps) {
  return (
    <BaseToggleGroup className={cx(styles['root'], className)} {...props}>
      {children}
    </BaseToggleGroup>
  )
}
