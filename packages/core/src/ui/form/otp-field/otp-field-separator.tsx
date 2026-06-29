'use client'

import type { ComponentProps } from 'react'

import { OTPField } from '@base-ui/react/otp-field'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Separator({
  className,
  ...rest
}: ComponentProps<typeof OTPField.Separator>) {
  return (
    <OTPField.Separator
      className={cx(styles['separator'], className)}
      {...rest}
    />
  )
}
