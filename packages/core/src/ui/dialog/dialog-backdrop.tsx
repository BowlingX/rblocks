'use client'

import type { ComponentProps } from 'react'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Backdrop({
  className,
  ...rest
}: ComponentProps<typeof BaseDialog.Backdrop>) {
  return (
    <BaseDialog.Backdrop
      forceRender
      className={cx(styles['backdrop'], className)}
      {...rest}
    />
  )
}
