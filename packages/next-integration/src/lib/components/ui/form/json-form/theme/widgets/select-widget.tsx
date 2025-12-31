import {
  enumOptionsIndexForValue,
  enumOptionsValueForIndex,
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import Select from '@/lib/components/ui/form/select/select'
import { useCallback, useMemo } from 'react'

/** The `SelectWidget` is a widget for rendering dropdowns.
 *  It is typically used with string properties constrained with enum options.
 *
 * @param props - The `WidgetProps` for this component
 */
export default function SelectWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  options,
  required,
  disabled,
  readonly,
  value,
  multiple,
  autofocus,
  onChange,
  onBlur,
  onFocus,
  defaultValue,
  placeholder,
}: WidgetProps<T, S, F>) {
  const { enumOptions, enumDisabled, emptyValue = null } = options

  const _onFocus = useCallback(() => {
    onFocus(id, enumOptionsValueForIndex<S>(value, enumOptions, emptyValue))
  }, [emptyValue, enumOptions, id, onFocus, value])

  const _onBlur = useCallback(() => {
    onBlur(id, enumOptionsValueForIndex<S>(value, enumOptions, emptyValue))
  }, [emptyValue, enumOptions, id, onBlur, value])

  const items =
    enumOptions?.map(({ value, label }, index: number) => ({
      value: multiple ? value : value === null ? null : index.toString(),
      label: label,
      disabled: Array.isArray(enumDisabled) && enumDisabled.includes(value),
    })) || []

  const triggerProps = useMemo(
    () => ({
      onFocus: _onFocus,
      onBlur: _onBlur,
      autoFocus: autofocus,
    }),
    [_onFocus, _onBlur, autofocus],
  )
  return (
    <div className="p-0.5">
      <Select
        multiple={multiple}
        options={items}
        value={
          enumOptionsIndexForValue<S>(
            value ?? defaultValue,
            enumOptions,
            multiple,
          ) || emptyValue
        }
        onValueChange={(selectedValue) => {
          onChange(
            enumOptionsValueForIndex<S>(selectedValue, enumOptions, emptyValue),
          )
        }}
        disabled={disabled || readonly}
        required={required}
        placeholder={placeholder}
        triggerProps={triggerProps}
      />
    </div>
  )
}
