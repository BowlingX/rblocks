import { CombinedGraphQLErrors } from '@apollo/client'

export interface FieldError {
  /** Dotted path into the submitted input; empty for the whole input. */
  path: string
  message: string
}

function isFieldError(value: unknown): value is FieldError {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate['path'] === 'string' &&
    typeof candidate['message'] === 'string'
  )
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
