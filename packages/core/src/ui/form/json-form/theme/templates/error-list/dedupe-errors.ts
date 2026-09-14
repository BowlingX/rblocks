import type { RJSFValidationError } from '@rjsf/utils'

import { uniqBy } from 'es-toolkit'

export function errorKey(error: RJSFValidationError) {
  return `${error.property ?? ''}|${error.name ?? ''}|${error.message ?? ''}`
}

export function dedupeErrors(errors: RJSFValidationError[]) {
  return uniqBy(errors, errorKey)
}
