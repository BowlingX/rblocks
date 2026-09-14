'use client'

import type { ComponentProps } from 'react'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Title(props: ComponentProps<typeof BaseDialog.Title>) {
  return <BaseDialog.Title {...props} />
}

export function Description({
  className,
  ...props
}: ComponentProps<typeof BaseDialog.Description>) {
  return (
    <BaseDialog.Description
      className={cx(styles['description'], className)}
      {...props}
    />
  )
}

export function Close(props: ComponentProps<typeof BaseDialog.Close>) {
  return <BaseDialog.Close {...props} />
}
