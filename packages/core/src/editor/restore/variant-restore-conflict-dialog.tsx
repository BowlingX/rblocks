'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import {
  fieldErrorSchema,
  useFormSubmitState,
  useJsonFormState,
} from '#ui/form/json-form'

import { ConflictDialogShell } from './conflict-dialog-shell.js'
import { ConflictFormShell } from './conflict-form-shell.js'
import { messages } from './variant-restore-conflict-dialog.lang.js'
import {
  type VariantOption,
  type VariantRestoreFormData,
  buildVariantRestoreSchemaProps,
} from './variant-restore-conflict.schema.js'

export interface VariantRestoreConflict {
  historyId: string
  /** Localized, error-code-resolved message shown as an info alert. */
  message: string
}

export interface VariantRestoreResult {
  ok: boolean
  message?: string
}

interface VariantRestoreConflictDialogProps {
  conflict: VariantRestoreConflict | null
  variantOptions: VariantOption[]
  onResolve: (variantId: string) => Promise<VariantRestoreResult>
  onCancel: () => void
}

interface ConflictFormProps {
  message: string
  variantOptions: VariantOption[]
  onResolve: (variantId: string) => Promise<VariantRestoreResult>
  onCancel: () => void
}

function ConflictForm({
  message,
  variantOptions,
  onResolve,
  onCancel,
}: ConflictFormProps) {
  const intl = useIntl()
  const schemaProps = useMemo(
    () => buildVariantRestoreSchemaProps(intl, variantOptions),
    [intl, variantOptions],
  )
  const initial = useMemo<VariantRestoreFormData>(
    () => ({ variant: variantOptions[0]?.value ?? '' }),
    [variantOptions],
  )
  const {
    extraErrors,
    setExtraErrors,
    submitting,
    setSubmitting,
    clearExtraErrors,
  } = useFormSubmitState()
  const { formData, handleChange } = useJsonFormState(initial, clearExtraErrors)

  const handleSubmit = useCallback(
    (event: IChangeEvent<VariantRestoreFormData>) => {
      const variant = event.formData?.variant
      if (!variant) return
      void (async () => {
        setSubmitting(true)
        setExtraErrors(undefined)
        try {
          const result = await onResolve(variant)
          if (!result.ok && result.message) {
            setExtraErrors(fieldErrorSchema(result.message, 'variant'))
          }
        } finally {
          setSubmitting(false)
        }
      })()
    },
    [onResolve, setExtraErrors, setSubmitting],
  )

  return (
    <ConflictFormShell<VariantRestoreFormData>
      title={intl.formatMessage(messages.title)}
      message={message}
      schemaProps={schemaProps}
      formData={formData}
      extraErrors={extraErrors}
      submitting={submitting}
      onChange={handleChange}
      onSubmit={handleSubmit}
      onCancel={onCancel}
    />
  )
}

export function VariantRestoreConflictDialog({
  conflict,
  variantOptions,
  onResolve,
  onCancel,
}: VariantRestoreConflictDialogProps) {
  const intl = useIntl()

  return (
    <ConflictDialogShell
      open={conflict !== null}
      ariaLabel={intl.formatMessage(messages.title)}
      onCancel={onCancel}
    >
      {conflict && (
        <ConflictForm
          key={conflict.historyId}
          message={conflict.message}
          variantOptions={variantOptions}
          onResolve={onResolve}
          onCancel={onCancel}
        />
      )}
    </ConflictDialogShell>
  )
}
