'use client'

import type { ComponentProps } from 'react'

import { Progress as BaseProgress } from '@base-ui/react/progress'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Value({
  className,
  ...rest
}: ComponentProps<typeof BaseProgress.Value>) {
  return (
    <BaseProgress.Value className={cx(styles['value'], className)} {...rest} />
  )
}
