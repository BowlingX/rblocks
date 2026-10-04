'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import { useJsonFormState } from '#ui/form/json-form'

import type { ResolveFn, ResolveOptions } from './restore-conflict.types.js'

import { ConflictFormShell } from './conflict-form-shell.js'
import { messages } from './restore-conflict-dialog.lang.js'
import { textConflictSchemaProps } from './restore-conflict-dialog.schema.js'
import { useConflictSubmit } from './use-conflict-submit.js'

type TextConflictField = keyof typeof textConflictSchemaProps
type TextConflictFormData = Partial<Record<TextConflictField, string>>

const TEXT_CONFLICTS = {
  slug: {
    title: messages.slugTitle,
    initial: { slug: '' },
    resolve: (slug: string): ResolveOptions => ({ newSlug: slug }),
  },
  name: {
    title: messages.nameTitle,
    initial: { name: '' },
    resolve: (name: string): ResolveOptions => ({ newName: name }),
  },
}

interface TextConflictFormProps {
  field: TextConflictField
  message: string
  onResolve: ResolveFn
  onCancel: () => void
}

/** Restore conflict resolved by entering a new slug or name. */
export function TextConflictForm({
  field,
  message,
  onResolve,
  onCancel,
}: TextConflictFormProps) {
  const intl = useIntl()
  const conflict = TEXT_CONFLICTS[field]
  const schemaProps = useMemo(
    () => textConflictSchemaProps[field](intl),
    [field, intl],
  )
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useConflictSubmit(field, onResolve)
  const { formData, handleChange } = useJsonFormState<TextConflictFormData>(
    conflict.initial,
    clearExtraErrors,
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<TextConflictFormData>) => {
      const value = event.formData?.[field]?.trim()
      if (!value) return
      void submit(conflict.resolve(value))
    },
    [conflict, field, submit],
  )

  return (
    <ConflictFormShell<TextConflictFormData>
      title={intl.formatMessage(conflict.title)}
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
