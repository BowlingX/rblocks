'use client'

import type { ComponentProps } from 'react'

import { Toast as BaseToast } from '@base-ui/react/toast'
import { cx } from 'cva'

import styles from './styles.module.css'

function pulseClassName(updateKey: number | undefined) {
  if (!updateKey) return
  return updateKey % 2 === 0 ? styles['pulseEven'] : styles['pulseOdd']
}

export function Root({
  className,
  toast,
  ...rest
}: ComponentProps<typeof BaseToast.Root>) {
  return (
    <BaseToast.Root
      toast={toast}
      className={cx(styles['root'], pulseClassName(toast.updateKey), className)}
      {...rest}
    />
  )
}
