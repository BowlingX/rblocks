'use client'

import type { ComponentProps, ReactNode } from 'react'

import { Field as BaseField } from '@base-ui/react/field'
import { cx } from 'cva'

import { fieldSurface, fieldText } from '#ui/form/field-surface.js'

import styles from './styles.module.css'

export interface TextareaProps extends Omit<
  ComponentProps<'textarea'>,
  'rows'
> {
  /** Monospaced text, for pasted code such as keys or JSON */
  mono?: boolean
  /** Interactive control in the top inline-end corner, e.g. copy */
  endAction?: ReactNode
}

/** Multi-line text in the same chrome as `Input`; grows from three to twelve lines, then scrolls. */
export function Textarea({
  className,
  mono,
  endAction,
  ...rest
}: TextareaProps) {
  const textarea = (
    <BaseField.Control
      render={<textarea />}
      className={cx(
        fieldSurface(),
        fieldText(),
        styles['textarea'],
        mono && styles['mono'],
        endAction && styles['withEndAction'],
        className,
      )}
      {...(rest as unknown as BaseField.Control.Props)}
    />
  )
  if (!endAction) return textarea
  return (
    <div className={styles['wrapper']}>
      {textarea}
      <div className={styles['endAction']}>{endAction}</div>
    </div>
  )
}
