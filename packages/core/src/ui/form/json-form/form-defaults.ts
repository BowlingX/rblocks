import { getDefaultFormState } from '@rjsf/utils'

import type { ConvertedSchema } from './json-schema/create-form-schema.js'

// Without 'never', RJSF re-merges array defaults index-wise into existing
// rows, resurfacing removed values; initial defaults still populate.
export const DEFAULT_FORM_STATE_BEHAVIOR = {
  arrayMinItems: { populate: 'never' },
} as const

/** The data a `JsonForm` holds for `data` once it filled in the schema's defaults. */
export function withFormDefaults<T>(
  { validator, jsonSchema }: Pick<ConvertedSchema, 'validator' | 'jsonSchema'>,
  data: T,
) {
  return getDefaultFormState(
    validator,
    jsonSchema,
    data,
    jsonSchema,
    false,
    DEFAULT_FORM_STATE_BEHAVIOR,
  ) as T
}
