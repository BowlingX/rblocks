'use client'

import type { ComponentProps } from 'react'

import { Toast as BaseToast } from '@base-ui/react/toast'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Viewport({
  className,
  ...rest
}: ComponentProps<typeof BaseToast.Viewport>) {
  return (
    <BaseToast.Viewport
      className={cx(styles['viewport'], className)}
      {...rest}
    />
  )
}
