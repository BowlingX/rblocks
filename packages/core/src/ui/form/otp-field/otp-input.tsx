'use client'

import type { ComponentProps } from 'react'

import { Input } from './otp-field-input.js'
import { Root } from './otp-field-root.js'

export interface OtpInputProps extends Omit<
  ComponentProps<typeof Root>,
  'length' | 'children'
> {
  /** The number of OTP input slots */
  length?: number
  /** Focus the first slot when the field mounts */
  initialFocus?: boolean
}

export function OtpInput({ length = 6, initialFocus, ...rest }: OtpInputProps) {
  return (
    <Root length={length} {...rest}>
      {Array.from({ length }, (_, index) => (
        // oxlint-disable-next-line jsx_a11y/no-autofocus
        <Input key={index} autoFocus={index === 0 ? initialFocus : undefined} />
      ))}
    </Root>
  )
}
