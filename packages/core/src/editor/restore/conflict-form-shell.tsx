'use client'

import type { ReactNode } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { ErrorSchema } from '@rjsf/utils'

import { useIntl } from 'react-intl'

import type { ConvertedSchema } from '#ui/form/json-form/json-schema'

import { FormActions } from '#app/ui/form-actions'
import { Alert } from '#ui/alert'
import { Dialog } from '#ui/dialog'
import { JsonForm } from '#ui/form/json-form'

import { messages } from './restore-conflict-dialog.lang.js'

interface ConflictFormShellProps<T> {
  title: string
  /** The conflict reason, shown as an info alert above the dialog. */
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
      <FormActions
        panel
        submitting={submitting}
        label={intl.formatMessage(messages.restore)}
        submittingLabel={intl.formatMessage(messages.restoring)}
        onCancel={onCancel}
      />
    </JsonForm>
  )

  return (
    <>
      <Dialog.Above>
        <Alert variant="info">{message}</Alert>
      </Dialog.Above>
      {wrap ? wrap(form) : form}
    </>
  )
}
