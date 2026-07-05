'use client'

import type { ComponentProps } from 'react'

import { Progress as BaseProgress } from '@base-ui/react/progress'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Indicator({
  className,
  ...rest
}: ComponentProps<typeof BaseProgress.Indicator>) {
  return (
    <BaseProgress.Indicator
      className={cx(styles['indicator'], className)}
      {...rest}
    />
  )
}
