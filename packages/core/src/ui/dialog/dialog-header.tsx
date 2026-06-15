'use client'

import type { ComponentProps, ReactNode } from 'react'

import { Dialog as BaseDialog } from '@base-ui/react/dialog'
import { cx } from 'cva'

import { surfaceHeader, surfaceTitle } from '#ui/surface'

import styles from './styles.module.css'

export interface DialogHeaderProps extends Omit<
  ComponentProps<'div'>,
  'title'
> {
  /** The title displayed in the header. Wired into the dialog's accessible name via `BaseDialog.Title`. */
  title: ReactNode
  /** Optional content displayed at the end of the header (actions, badges, close button). */
  suffix?: ReactNode
  /** Pass-through props for the underlying `BaseDialog.Title` element. */
  titleProps?: ComponentProps<typeof BaseDialog.Title>
}

export function Header({
  title,
  suffix,
  titleProps,
  className,
  ...rest
}: DialogHeaderProps) {
  return (
    <div className={cx(styles['headerWrapper'], className)} {...rest}>
      <div className={surfaceHeader({ class: styles['header'] })}>
        <BaseDialog.Title
          {...titleProps}
          className={surfaceTitle({ class: titleProps?.className })}
        >
          {title}
        </BaseDialog.Title>
        {suffix}
      </div>
    </div>
  )
}
