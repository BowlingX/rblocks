'use client'

import type { ComponentProps } from 'react'

import { OTPFieldPreview as BaseOTPField } from '@base-ui/react/otp-field'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Root({
  className,
  ...rest
}: ComponentProps<typeof BaseOTPField.Root>) {
  return (
    <BaseOTPField.Root className={cx(styles['root'], className)} {...rest} />
  )
}
