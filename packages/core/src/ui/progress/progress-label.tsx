'use client'

import type { ComponentProps } from 'react'

import { Progress as BaseProgress } from '@base-ui/react/progress'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Label({
  className,
  ...rest
}: ComponentProps<typeof BaseProgress.Label>) {
  return (
    <BaseProgress.Label className={cx(styles['label'], className)} {...rest} />
  )
}
