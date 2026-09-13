import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import { CopyField } from '#ui/copy-button/copy-field.jsx'

export function CopyWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({ id, value, placeholder }: WidgetProps<T, S, F>) {
  return (
    <CopyField id={id} value={String(value ?? '')} placeholder={placeholder} />
  )
}
