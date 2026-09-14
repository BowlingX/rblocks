'use client'

import { type ReactNode, useId } from 'react'

import { cx } from 'cva'

import { Field } from '#ui/form/field'
import { Input, type InputProps } from '#ui/form/input'

import { CopyButton } from './copy-button.js'
import styles from './styles.module.css'

export interface CopyFieldProps extends Omit<
  InputProps,
  'value' | 'endAction' | 'readOnly'
> {
  value: string
  /** Wraps the input in a labelled `Field`; omit to render the bare input. */
  label?: ReactNode
  /** Where the label sits relative to the control. Defaults to `Field`'s own default. */
  labelPosition?: 'side' | 'top'
}

/** Read-only monospace value with a copy button, for ids, URLs and one-time secrets. */
export function CopyField({
  value,
  label,
  labelPosition,
  className,
  id,
  ...rest
}: CopyFieldProps) {
  const fallbackId = useId()
  const controlId = id ?? fallbackId
  const input = (
    <Input
      {...rest}
      id={controlId}
      readOnly
      value={value}
      className={cx(styles['value'], className)}
      endAction={<CopyButton value={value} />}
    />
  )
  if (!label) return input
  return (
    <Field label={label} controlId={controlId} labelPosition={labelPosition}>
      {input}
    </Field>
  )
}
