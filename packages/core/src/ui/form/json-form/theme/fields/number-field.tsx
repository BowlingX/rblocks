import { useCallback } from 'react'

import {
  type FieldProps,
  type RJSFSchema,
  type StrictRJSFSchema,
  asNumber,
} from '@rjsf/utils'

import type { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

/**
 * Enforce actual numbers for the number field
 * TODO: Revisit react-jsonschema-form releases later
 * Related issues https://github.com/rjsf-team/react-jsonschema-form/issues/5241;
 */
export function NumberField<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: FieldProps<T, S, F>) {
  const { registry, onChange } = props
  const StringField = registry.fields['StringField']!
  const handleChange = useCallback<FieldProps<T, S, F>['onChange']>(
    (value, ...rest) =>
      onChange(
        (typeof value === 'string' ? asNumber(value) : value) as T,
        ...rest,
      ),
    [onChange],
  )
  return <StringField {...props} onChange={handleChange} />
}
