import { CombinedGraphQLErrors } from '@apollo/client'

import { hasStringFields } from '#utils/has-string-fields.js'

export interface FieldError {
  /** Dotted path into the submitted input; empty for the whole input. */
  path: string
  message: string
}

const FIELD_ERROR_KEYS = ['path', 'message'] as const

function isFieldError(value: unknown): value is FieldError {
  return hasStringFields(value, FIELD_ERROR_KEYS)
}

export function extractFieldErrors(error: unknown): FieldError[] | null {
  if (!CombinedGraphQLErrors.is(error)) return null
  for (const e of error.errors) {
    const list = e.extensions?.['fieldErrors']
    if (
      Array.isArray(list) &&
      list.length > 0 &&
      list.every((entry) => isFieldError(entry))
    ) {
      return list
    }
  }
  return null
}
