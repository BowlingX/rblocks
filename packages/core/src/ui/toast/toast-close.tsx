'use client'

import type { ComponentProps } from 'react'

import { Toast as BaseToast } from '@base-ui/react/toast'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Close({
  className,
  ...rest
}: ComponentProps<typeof BaseToast.Close>) {
  return (
    <BaseToast.Close className={cx(styles['close'], className)} {...rest} />
  )
}

export const Action = BaseToast.Action
