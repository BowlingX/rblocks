import {
  enumOptionsIndexForValue,
  enumOptionsValueForIndex,
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type WidgetProps,
} from '@rjsf/utils'
import { useCallback, useMemo } from 'react'
import { Combobox } from '#ui/form/combobox'

/** The `ComboboxWidget` is a searchable dropdown widget for enum fields.
 *  It provides the same functionality as SelectWidget but with type-ahead search.
 *
 * @param props - The `WidgetProps` for this component
 */
export function ComboboxWidget<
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
  defaultValue,
  placeholder,
}: WidgetProps<T, S, F>) {
  const {
    enumOptions,
    enumDisabled,
    emptyValue,
    placeholder: optionsPlaceholder,
  } = options

  const clearable = 'emptyValue' in options

  const handleClear = useCallback(() => {
    onChange(emptyValue)
  }, [onChange, emptyValue])

  const items = useMemo(
    () =>
      enumOptions?.map(({ value, label }, index: number) => ({
        value: multiple ? value : value === null ? null : index.toString(),
        label: label,
        disabled: Array.isArray(enumDisabled) && enumDisabled.includes(value),
      })) || [],
    [enumOptions, enumDisabled, multiple],
  )

  const handleValueChange = useCallback(
    (selectedValue: string | string[] | null) => {
      if (selectedValue == null) {
        onChange(emptyValue)
      } else if (multiple) {
        onChange(selectedValue)
      } else {
        onChange(
          enumOptionsValueForIndex<S>(selectedValue, enumOptions, emptyValue),
        )
      }
    },
    [onChange, emptyValue, enumOptions, multiple],
  )

  return (
    <Combobox
      id={id}
      multiple={multiple}
      options={items}
      value={
        multiple
          ? (value ?? defaultValue ?? [])
          : (enumOptionsIndexForValue<S>(
              value ?? defaultValue,
              enumOptions,
              multiple,
            )?.toString() ?? null)
      }
      onValueChange={handleValueChange}
      disabled={disabled || readonly}
      clearable={clearable}
      onClear={handleClear}
      placeholder={placeholder ?? (optionsPlaceholder as string)}
      inputProps={{ autoFocus: autofocus }}
    />
  )
}
