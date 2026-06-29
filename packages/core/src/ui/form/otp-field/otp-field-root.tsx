'use client'

import type { ComponentProps } from 'react'

import { OTPField } from '@base-ui/react/otp-field'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Root({
  className,
  ...rest
}: ComponentProps<typeof OTPField.Root>) {
  return <OTPField.Root className={cx(styles['root'], className)} {...rest} />
}
