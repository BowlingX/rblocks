'use client'

import type { ComponentProps } from 'react'

import { OTPField } from '@base-ui/react/otp-field'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Input({
  className,
  ...rest
}: ComponentProps<typeof OTPField.Input>) {
  return <OTPField.Input className={cx(styles['slot'], className)} {...rest} />
}
