'use client'

import { cx } from 'cva'

import { Input, type InputProps } from '#ui/form/input'

import { CopyButton } from './copy-button.js'
import styles from './styles.module.css'

export interface CopyFieldProps extends Omit<
  InputProps,
  'value' | 'endAdornment' | 'readOnly'
> {
  value: string
}

/** Read-only monospace value with a copy button, for ids, URLs and one-time secrets. */
export function CopyField({ value, className, ...rest }: CopyFieldProps) {
  return (
    <Input
      {...rest}
      readOnly
      value={value}
      className={cx(styles['value'], className)}
      endAction={<CopyButton value={value} />}
    />
  )
}
