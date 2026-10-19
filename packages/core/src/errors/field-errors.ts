import { CombinedGraphQLErrors } from '@apollo/client'

import { fieldErrorsOf } from './details.js'

export function extractFieldErrors(error: unknown) {
  if (!CombinedGraphQLErrors.is(error)) return null
  for (const e of error.errors) {
    const list = fieldErrorsOf(e.extensions?.['fieldErrors'])
    if (list) return list
  }
  return null
}
