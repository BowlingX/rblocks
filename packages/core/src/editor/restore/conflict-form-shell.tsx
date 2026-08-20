'use client'

import type { ReactNode } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { ErrorSchema } from '@rjsf/utils'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import type { ConvertedSchema } from '#ui/form/json-form/json-schema'

import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { JsonForm } from '#ui/form/json-form'
import { framelessPanels, Panel } from '#ui/panel'

import styles from './conflict-form-shell.module.css'
import { messages } from './restore-conflict-dialog.lang.js'

interface ConflictFormShellProps<T> {
  title: string
  /** The conflict reason, shown as an info alert above the form card. */
  message: string
  schemaProps: ConvertedSchema
  formData: T
  extraErrors?: ErrorSchema<unknown>
  submitting: boolean
  onChange: (event: IChangeEvent<T>) => void
  onSubmit: (event: IChangeEvent<T>) => unknown
  onCancel: () => void
  /** Wraps the form (e.g. custom-control providers for the location field). */
  wrap?: (form: ReactNode) => ReactNode
}

export function ConflictFormShell<T>({
  title,
  message,
  schemaProps,
  formData,
  extraErrors,
  submitting,
  onChange,
  onSubmit,
  onCancel,
  wrap,
}: ConflictFormShellProps<T>) {
  const intl = useIntl()
  const form = (
    <JsonForm<T>
      className={cx(styles['card'], framelessPanels)}
      title={title}
      aria-label={title}
      schema={schemaProps.jsonSchema}
      uiSchema={schemaProps.uiSchema}
      validator={schemaProps.validator}
      formData={formData}
      extraErrors={extraErrors}
      onChange={onChange}
      onSubmit={onSubmit}
    >
      <Panel.Footer>
        <Button variant="ghost" onClick={onCancel} disabled={submitting}>
          {intl.formatMessage(messages.cancel)}
        </Button>
        <Button type="submit" variant="primary" disabled={submitting}>
          {intl.formatMessage(
            submitting ? messages.restoring : messages.restore,
          )}
        </Button>
      </Panel.Footer>
    </JsonForm>
  )

  return (
    <div className={styles['stack']}>
      <Alert variant="info">{message}</Alert>
      {wrap ? wrap(form) : form}
    </div>
  )
}
