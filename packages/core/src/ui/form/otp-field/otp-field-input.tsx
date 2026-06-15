'use client'

import type { ComponentProps } from 'react'

import { OTPFieldPreview as BaseOTPField } from '@base-ui/react/otp-field'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Input({
  className,
  ...rest
}: ComponentProps<typeof BaseOTPField.Input>) {
  return (
    <BaseOTPField.Input className={cx(styles['slot'], className)} {...rest} />
  )
}
