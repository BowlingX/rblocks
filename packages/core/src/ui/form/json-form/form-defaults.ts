import {
  getDefaultFormState,
  type RJSFSchema,
  type ValidatorType,
} from '@rjsf/utils'
import { isEqual } from 'es-toolkit'

// Without 'never', RJSF re-merges array defaults index-wise into existing
// rows, resurfacing removed values; initial defaults still populate.
export const DEFAULT_FORM_STATE_BEHAVIOR = {
  arrayMinItems: { populate: 'never' },
} as const

/** The data a `JsonForm` holds for `data` once it filled in the schema's defaults. */
export function withFormDefaults<T>(
  validator: ValidatorType,
  schema: RJSFSchema,
  data: T,
) {
  return getDefaultFormState(
    validator,
    schema,
    data,
    schema,
    false,
    DEFAULT_FORM_STATE_BEHAVIOR,
  ) as T
}

// oxlint-disable-next-line unicorn/prefer-structured-clone -- drops the undefined keys RJSF leaves on cleared fields, as a save request does
const asSaved = (data: unknown): unknown => JSON.parse(JSON.stringify(data))

/** Whether form values save differently from `stored`; keys RJSF leaves undefined on cleared fields count as absent. */
export function formDataDiffers(values: unknown, stored: unknown) {
  return !isEqual(asSaved(values), asSaved(stored))
}
