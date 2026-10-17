import { useCallback } from 'react'

import {
  type FieldProps,
  type RJSFSchema,
  type StrictRJSFSchema,
  asNumber,
} from '@rjsf/utils'

import type { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

/**
 * Passes numbers through to the number widget. RJSF's own field (6.11) still hands a
 * locale-formatted string to `text` widgets in comma-decimal locales, and the theme renders
 * numbers through the `text` widget.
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
