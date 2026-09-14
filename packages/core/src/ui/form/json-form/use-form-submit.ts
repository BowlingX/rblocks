'use client'

import { useCallback } from 'react'

import type { ErrorSchema } from '@rjsf/utils'

import { useFormSubmitState } from './use-form-submit-state.js'

/**
 * Submit state for a form whose errors come back from the server: runs the
 * action, keeps `submitting` in step and turns a failure into field errors.
 */
export function useFormSubmit(
  toErrorSchema?: (error: unknown) => ErrorSchema<unknown>,
) {
  const state = useFormSubmitState()
  const { setSubmitting, setExtraErrors } = state

  const submit = useCallback(
    async (action: () => Promise<unknown>) => {
      setSubmitting(true)
      try {
        await action()
        return true
      } catch (error) {
        if (!toErrorSchema) throw error
        setExtraErrors(toErrorSchema(error))
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [setSubmitting, setExtraErrors, toErrorSchema],
  )

  return { ...state, submit }
}
