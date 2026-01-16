import {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import NumberField from '@/lib/components/ui/form/number-field'
import { useCallback } from 'react'

/**
 * UpDownWidget using NumberField component for numeric input with increment/decrement buttons.
 * Used for number and integer fields.
 */
export default function UpDownWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  disabled,
  readonly,
  value,
  onChange,
  onBlur,
  onFocus,
  schema,
  placeholder,
}: WidgetProps<T, S, F>) {
  const handleChange = useCallback(
    (newValue: number | null) => {
      onChange(newValue)
    },
    [onChange],
  )

  const handleFocus = useCallback(() => {
    onFocus(id, value)
  }, [id, onFocus, value])

  const handleBlur = useCallback(() => {
    onBlur(id, value)
  }, [id, onBlur, value])

  // Determine step based on schema type
  const step = schema.multipleOf ?? (schema.type === 'integer' ? 1 : undefined)

  return (
    <NumberField
      value={value ?? null}
      onValueChange={handleChange}
      disabled={disabled || readonly}
      onFocus={handleFocus}
      onBlur={handleBlur}
      min={schema.minimum}
      max={schema.maximum}
      step={step}
      placeholder={placeholder}
    />
  )
}
