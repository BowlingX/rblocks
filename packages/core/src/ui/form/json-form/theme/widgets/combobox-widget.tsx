import { useMemo } from 'react'

import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import { Combobox } from '#ui/form/combobox'
import { useEnumSelectionWidget } from '#ui/form/json-form/theme/widget-hooks.js'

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
  const { enumOptions, enumDisabled, placeholder: optionsPlaceholder } = options

  const {
    clearable,
    handleClear,
    items,
    handleValueChange,
    singleSelectedIndex,
    multipleValue,
  } = useEnumSelectionWidget<S>({
    enumOptions,
    enumDisabled,
    options,
    value,
    defaultValue,
    multiple,
    onChange,
  })

  const inputProps = useMemo(() => ({ autoFocus: autofocus }), [autofocus])

  return (
    <Combobox
      id={id}
      multiple={multiple}
      options={items}
      value={
        multiple ? multipleValue : (singleSelectedIndex?.toString() ?? null)
      }
      onValueChange={handleValueChange}
      disabled={disabled || readonly}
      clearable={clearable}
      onClear={handleClear}
      placeholder={placeholder ?? (optionsPlaceholder as string)}
      inputProps={inputProps}
    />
  )
}
