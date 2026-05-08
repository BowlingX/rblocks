'use client'

import type { ComponentProps } from 'react'

import { clsx } from 'clsx'

import { Input } from '#ui/form/input'

import styles from './preview-input.module.css'

export interface PreviewInputProps extends Omit<
  ComponentProps<typeof Input>,
  'type' | 'readOnly' | 'value'
> {
  /** Preview text to display. Falls back to `(empty)` when blank. */
  value: string
}

/**
 * Readonly button-styled input used as a popover trigger that previews a
 * nested object/array. Renders `(empty)` when `value` is blank.
 */
export function PreviewInput({ value, className, ...rest }: PreviewInputProps) {
  return (
    <Input
      {...rest}
      type="button"
      readOnly
      value={value || '(empty)'}
      className={clsx(styles['previewInput'], className)}
    />
  )
}
