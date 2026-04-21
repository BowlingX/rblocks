import { useCallback } from 'react'

import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import { useWidgetFocusHandlers } from '#ui/form/json-form/theme/widget-hooks.js'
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

  const { handleFocus, handleBlur } = useWidgetFocusHandlers(
    id,
    value,
    onFocus,
    onBlur,
  )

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
