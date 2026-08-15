'use client'

import type { ComponentProps, ReactNode } from 'react'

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
  /** Renders inside a `Panel.Footer` (for forms whose panel frames a dialog) */
  panel?: boolean
  onCancel?: () => void
}

export function FormActions({
  submitting = false,
  leading,
  label,
  submittingLabel = label,
  submitVariant = 'primary',
  panel,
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
        variant={submitVariant}
        size="sm"
        disabled={submitting}
      >
        {submitting ? submittingLabel : label}
      </Button>
    </>
  )

  if (panel) return <Panel.Footer>{buttons}</Panel.Footer>

  return <div className={styles['root']}>{buttons}</div>
}
