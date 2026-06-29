'use client'

import { useCallback } from 'react'

import { fieldErrorSchema, useFormSubmitState } from '#ui/form/json-form'

import type {
  ResolveFn,
  ResolveOptions,
  RestoreConflictKind,
} from './restore-conflict.types.js'

/**
 * Form-submit state for a conflict resolution form: runs the resolver and
 * surfaces a field-level `extraErrors` only when a submit returns the *same*
 * conflict kind again. A different kind switches the dialog form; a resolved
 * outcome closes it. The initial reason is shown separately as an info alert.
 */
export function useConflictSubmit(
  kind: RestoreConflictKind,
  field: string,
  onResolve: ResolveFn,
) {
  const {
    extraErrors,
    setExtraErrors,
    submitting,
    setSubmitting,
    clearExtraErrors,
  } = useFormSubmitState()

  const submit = useCallback(
    async (opts: ResolveOptions) => {
      setSubmitting(true)
      setExtraErrors(undefined)
      try {
        const outcome = await onResolve(opts)
        if (outcome.status === 'conflict' && outcome.kind === kind) {
          setExtraErrors(fieldErrorSchema(outcome.message, field))
        }
      } finally {
        setSubmitting(false)
      }
    },
    [onResolve, kind, field, setExtraErrors, setSubmitting],
  )

  return { extraErrors, submitting, clearExtraErrors, submit }
}
