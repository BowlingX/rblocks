'use client'

import type { ComponentProps } from 'react'

import { Toast as BaseToast } from '@base-ui/react/toast'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Content({
  className,
  ...rest
}: ComponentProps<typeof BaseToast.Content>) {
  return (
    <BaseToast.Content className={cx(styles['content'], className)} {...rest} />
  )
}

export function Title({
  className,
  ...rest
}: ComponentProps<typeof BaseToast.Title>) {
  return (
    <BaseToast.Title className={cx(styles['title'], className)} {...rest} />
  )
}

export function Description({
  className,
  ...rest
}: ComponentProps<typeof BaseToast.Description>) {
  return (
    <BaseToast.Description
      className={cx(styles['description'], className)}
      {...rest}
    />
  )
}
