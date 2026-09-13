'use client'

import { useCallback } from 'react'

import { fieldErrorSchema, useFormSubmitState } from '#ui/form/json-form'

import type { ResolveFn, ResolveOptions } from './restore-conflict.types.js'

/**
 * Form-submit state for a conflict resolution form: runs the resolver and shows
 * a failed submit as a field-level `extraErrors`. A different conflict switches
 * the dialog to its form instead, and a resolved outcome closes it. The initial
 * reason is shown separately as an info alert.
 */
export function useConflictSubmit(field: string, onResolve: ResolveFn) {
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
        if (outcome.status === 'failed') {
          setExtraErrors(fieldErrorSchema(outcome.message, field))
        }
      } finally {
        setSubmitting(false)
      }
    },
    [onResolve, field, setExtraErrors, setSubmitting],
  )

  return { extraErrors, submitting, clearExtraErrors, submit }
}
