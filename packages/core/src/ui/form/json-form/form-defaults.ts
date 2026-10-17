import { getDefaultFormState } from '@rjsf/utils'

import type { ConvertedSchema } from './json-schema/create-form-schema.js'

/**
 * RJSF default-state options. `populate: 'never'` keeps removed array rows from coming back through
 * index-wise default merges; `requiredBooleanDefault: 'skip'` leaves an unanswered boolean unset
 * instead of storing `false`.
 */
export const DEFAULT_FORM_STATE_BEHAVIOR = {
  arrayMinItems: { populate: 'never' },
  requiredBooleanDefault: 'skip',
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
