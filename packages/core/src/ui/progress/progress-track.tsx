'use client'

import type { ComponentProps } from 'react'

import { Progress as BaseProgress } from '@base-ui/react/progress'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Track({
  className,
  ...rest
}: ComponentProps<typeof BaseProgress.Track>) {
  return (
    <BaseProgress.Track className={cx(styles['track'], className)} {...rest} />
  )
}
