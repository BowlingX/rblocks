'use client'

import type { ComponentProps } from 'react'

import { Toast as BaseToast } from '@base-ui/react/toast'
import { cx } from 'cva'

import { Button } from '#ui/button'
import { IconButton } from '#ui/icon-button'

import styles from './styles.module.css'

export function Close({
  className,
  'aria-label': ariaLabel,
  ...rest
}: ComponentProps<typeof BaseToast.Close> & { 'aria-label': string }) {
  return (
    <BaseToast.Close
      render={<IconButton aria-label={ariaLabel} />}
      className={cx(styles['close'], className)}
      {...rest}
    />
  )
}

export function Action({
  className,
  ...rest
}: ComponentProps<typeof BaseToast.Action>) {
  return (
    <BaseToast.Action
      render={<Button variant="secondary" size="sm" />}
      className={cx(styles['action'], className)}
      {...rest}
    />
  )
}
