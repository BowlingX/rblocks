'use client'

import type { ComponentProps, ReactNode } from 'react'

import { cx } from 'cva'
import { FormattedMessage } from 'react-intl'

import { Button } from '#ui/button'
import { Panel } from '#ui/panel'

import styles from './styles.module.css'

interface FormActionsProps {
  submitting?: boolean
  /** Actions pinned to the opposite edge, e.g. destructive or secondary icons. */
  leading?: ReactNode
  label: string
  submittingLabel?: string
  submitVariant?: ComponentProps<typeof Button>['variant']
  /** Renders as a footer bar: in a form whose panel frames a dialog, or with `form` below a `FormPane.Body` */
  panel?: boolean
  /** Id of the form to submit, for actions rendered outside of it */
  form?: string
  /** Where the buttons sit in the plain layout */
  align?: 'start' | 'end'
  /** Blocks submitting without the pending label, e.g. while nothing changed */
  disabled?: boolean
  onCancel?: () => void
}

export function FormActions({
  submitting = false,
  leading,
  label,
  submittingLabel = label,
  submitVariant = 'primary',
  panel,
  form,
  align = 'end',
  disabled = false,
  onCancel,
}: FormActionsProps) {
  const buttons = (
    <>
      {leading ? <div className={styles['leading']}>{leading}</div> : null}
      {onCancel && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          disabled={submitting}
        >
          <FormattedMessage defaultMessage="Cancel" />
        </Button>
      )}
      <Button
        type="submit"
        form={form}
        variant={submitVariant}
        size="sm"
        disabled={submitting || disabled}
      >
        {submitting ? submittingLabel : label}
      </Button>
    </>
  )

  if (panel) return <Panel.Footer>{buttons}</Panel.Footer>

  return (
    <div
      className={cx(styles['root'], align === 'start' && styles['alignStart'])}
    >
      {buttons}
    </div>
  )
}
