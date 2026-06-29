'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import { useJsonFormState } from '#ui/form/json-form'

import type { ResolveFn } from './restore-conflict.types.js'

import { ConflictFormShell } from './conflict-form-shell.js'
import { messages } from './restore-conflict-dialog.lang.js'
import {
  type SlugConflictFormData,
  buildSlugConflictSchemaProps,
} from './restore-conflict-dialog.schema.js'
import { useConflictSubmit } from './use-conflict-submit.js'

const INITIAL: SlugConflictFormData = { slug: '' }

interface SlugConflictFormProps {
  message: string
  onResolve: ResolveFn
  onCancel: () => void
}

export function SlugConflictForm({
  message,
  onResolve,
  onCancel,
}: SlugConflictFormProps) {
  const intl = useIntl()
  const schemaProps = useMemo(() => buildSlugConflictSchemaProps(intl), [intl])
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useConflictSubmit('slug', 'slug', onResolve)
  const { formData, handleChange } = useJsonFormState(INITIAL, clearExtraErrors)

  const handleSubmit = useCallback(
    (event: IChangeEvent<SlugConflictFormData>) => {
      const slug = event.formData?.slug?.trim()
      if (!slug) return
      void submit({ newSlug: slug })
    },
    [submit],
  )

  return (
    <ConflictFormShell<SlugConflictFormData>
      title={intl.formatMessage(messages.slugTitle)}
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
