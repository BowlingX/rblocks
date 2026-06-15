import type { RJSFSchema, StrictRJSFSchema, TitleFieldProps } from '@rjsf/utils'

import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

export function TitleFieldTemplate<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: TitleFieldProps<T, S, F>) {
  const { id, title, optionalDataControl } = props
  return (
    <span id={id}>
      {title}
      {optionalDataControl && <span>{optionalDataControl}</span>}
    </span>
  )
}
