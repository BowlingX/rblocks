'use client'

import type { ComponentProps } from 'react'

import { OTPFieldPreview as BaseOTPField } from '@base-ui/react/otp-field'
import { cx } from 'cva'

import styles from './styles.module.css'

export function Separator({
  className,
  ...rest
}: ComponentProps<typeof BaseOTPField.Separator>) {
  return (
    <BaseOTPField.Separator
      className={cx(styles['separator'], className)}
      {...rest}
    />
  )
}
