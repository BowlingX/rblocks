'use client'

import type { ComponentProps } from 'react'

import { Toast as BaseToast } from '@base-ui/react/toast'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Root({
  className,
  ...rest
}: ComponentProps<typeof BaseToast.Root>) {
  return <BaseToast.Root className={cx(styles['root'], className)} {...rest} />
}
