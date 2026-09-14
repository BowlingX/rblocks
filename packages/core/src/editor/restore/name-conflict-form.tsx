'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import { useJsonFormState } from '#ui/form/json-form'

import type { ResolveFn } from './restore-conflict.types.js'

import { ConflictFormShell } from './conflict-form-shell.js'
import { messages } from './restore-conflict-dialog.lang.js'
import {
  type NameConflictFormData,
  buildNameConflictSchemaProps,
} from './restore-conflict-dialog.schema.js'
import { useConflictSubmit } from './use-conflict-submit.js'

const INITIAL: NameConflictFormData = { name: '' }

interface NameConflictFormProps {
  message: string
  onResolve: ResolveFn
  onCancel: () => void
}

export function NameConflictForm({
  message,
  onResolve,
  onCancel,
}: NameConflictFormProps) {
  const intl = useIntl()
  const schemaProps = useMemo(() => buildNameConflictSchemaProps(intl), [intl])
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useConflictSubmit('name', onResolve)
  const { formData, handleChange } = useJsonFormState(INITIAL, clearExtraErrors)

  const handleSubmit = useCallback(
    (event: IChangeEvent<NameConflictFormData>) => {
      const name = event.formData?.name?.trim()
      if (!name) return
      void submit({ newName: name })
    },
    [submit],
  )

  return (
    <ConflictFormShell<NameConflictFormData>
      title={intl.formatMessage(messages.nameTitle)}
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
