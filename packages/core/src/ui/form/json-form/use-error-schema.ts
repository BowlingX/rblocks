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

const samePath = (path: string) => path

/**
 * Turns a failed mutation into form errors: server field errors land on their
 * fields, known codes on the field they map to, anything else on the form.
 * `mapPath` translates a mutation field name into a form path when the two
 * shapes differ.
 */
export function useErrorSchema(
  fieldByCode: FieldByCode = NO_FIELDS,
  mapPath: (path: string) => string = samePath,
) {
  const describeError = useErrorMessage()
  return useCallback(
    (error: unknown): ErrorSchema<unknown> => {
      const fieldErrors = extractFieldErrors(error)
      if (fieldErrors) {
        return fieldErrorsSchema(
          fieldErrors.map(({ path, message }) => ({
            path: path ? mapPath(path) : path,
            message,
          })),
        )
      }
      const code = extractErrorCode(error)
      const field = code ? fieldByCode[code] : undefined
      return fieldErrorSchema(
        describeError(error),
        field ? mapPath(field) : undefined,
      )
    },
    [describeError, fieldByCode, mapPath],
  )
}
