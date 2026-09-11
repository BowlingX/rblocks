'use client'

import { useCallback } from 'react'

import type { ErrorSchema } from '@rjsf/utils'

import type { ErrorCode } from '#errors'

import { extractErrorCode } from '#errors/extract-error-code.js'
import { extractFieldErrors } from '#errors/field-errors.js'
import { useErrorMessage } from '#errors/use-error-message.js'

import { fieldErrorSchema, fieldErrorsSchema } from './field-error-schema.js'

type FieldByCode = Partial<Record<ErrorCode, string>>

const NO_FIELDS: FieldByCode = {}

/**
 * Turns a failed mutation into form errors: server field errors land on their
 * fields, known codes on the field they map to, anything else on the form.
 */
export function useErrorSchema(fieldByCode: FieldByCode = NO_FIELDS) {
  const describeError = useErrorMessage()
  return useCallback(
    (error: unknown): ErrorSchema<unknown> => {
      const fieldErrors = extractFieldErrors(error)
      if (fieldErrors) return fieldErrorsSchema(fieldErrors)
      const code = extractErrorCode(error)
      return fieldErrorSchema(
        describeError(error),
        code ? fieldByCode[code] : undefined,
      )
    },
    [describeError, fieldByCode],
  )
}
