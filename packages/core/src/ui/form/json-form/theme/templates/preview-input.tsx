'use client'

import type { ComponentProps } from 'react'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { Input } from '#ui/form/input'
import { messages } from '#ui/form/json-form/json-form.lang.js'

import styles from './preview-input.module.css'

export interface PreviewInputProps extends Omit<
  ComponentProps<typeof Input>,
  'type' | 'readOnly' | 'value'
> {
  /** Preview text to display. Falls back to the empty label (`(empty)` by default) when blank. */
  value: string
}

/**
 * Readonly button-styled input used as a popover trigger that previews a
 * nested object/array. Renders the localized empty label when `value` is
 * blank.
 */
export function PreviewInput({ value, className, ...rest }: PreviewInputProps) {
  const intl = useIntl()
  return (
    <Input
      {...rest}
      type="button"
      readOnly
      value={value || intl.formatMessage(messages.empty)}
      className={cx(styles['previewInput'], className)}
    />
  )
}
