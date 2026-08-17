'use client'

import type { ComponentProps } from 'react'

import { OTPField } from '@base-ui/react/otp-field'
import { cx } from 'cva'

import { fieldSurface, fieldText } from '#ui/form/field-surface.js'

import styles from './styles.module.css'

export function Input({
  className,
  ...rest
}: ComponentProps<typeof OTPField.Input>) {
  return (
    <OTPField.Input
      className={cx(
        fieldSurface(),
        fieldText({ size: 'lg' }),
        styles['slot'],
        className,
      )}
      {...rest}
    />
  )
}
