import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'
import { useCallback } from 'react'
import { Switch } from '#ui/form/switch'

/**
 * CheckboxWidget using Switch component for a modern toggle appearance.
 * Used for boolean fields.
 */
export function CheckboxWidget<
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
  options,
  onFocus,
}: WidgetProps<T, S, F>) {
  const handleChange = useCallback(
    (checked: boolean) => {
      onChange(checked)
    },
    [onChange],
  )

  const handleFocus = useCallback(() => {
    onFocus(id, value)
  }, [id, onFocus, value])

  const handleBlur = useCallback(() => {
    onBlur(id, value)
  }, [id, onBlur, value])

  return (
    <Switch
      checked={value ?? false}
      label={options.placeholder}
      onCheckedChange={handleChange}
      disabled={disabled || readonly}
      onFocus={handleFocus}
      onBlur={handleBlur}
    />
  )
}
