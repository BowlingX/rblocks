import {
  enumOptionsIndexForValue,
  enumOptionsValueForIndex,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type WidgetProps,
} from '@rjsf/utils'
import { useCallback, useMemo } from 'react'
import { Select } from '#ui/form/select'

/** The `SelectWidget` is a widget for rendering dropdowns.
 *  It is typically used with string properties constrained with enum options.
 *
 * @param props - The `WidgetProps` for this component
 */
export function SelectWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  options,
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
  const { enumOptions, enumDisabled, emptyValue } = options

  const clearable = 'emptyValue' in options

  const handleClear = useCallback(() => {
    onChange(emptyValue)
  }, [onChange, emptyValue])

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
      id,
      onFocus: _onFocus,
      onBlur: _onBlur,
      autoFocus: autofocus,
    }),
    [_onFocus, _onBlur, autofocus, id],
  )
  return (
    <Select
      multiple={multiple}
      options={items}
      value={
        enumOptionsIndexForValue<S>(
          value ?? defaultValue,
          enumOptions,
          multiple,
        ) ?? null
      }
      onValueChange={(selectedValue) => {
        if (selectedValue == null) {
          onChange(emptyValue)
        } else {
          onChange(
            enumOptionsValueForIndex<S>(selectedValue, enumOptions, emptyValue),
          )
        }
      }}
      disabled={disabled || readonly}
      clearable={clearable}
      onClear={handleClear}
      placeholder={placeholder}
      triggerProps={triggerProps}
    />
  )
}
