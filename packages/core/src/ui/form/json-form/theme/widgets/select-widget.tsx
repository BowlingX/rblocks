import { useCallback, useMemo } from 'react'

import {
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type WidgetProps,
  enumOptionsValueForIndex,
} from '@rjsf/utils'

import { useEnumSelectionWidget } from '#ui/form/json-form/theme/widget-hooks.js'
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
  const { enumOptions, enumDisabled, placeholder: optionsPlaceholder } = options

  const {
    emptyValue,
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

  const _onFocus = useCallback(() => {
    onFocus(id, enumOptionsValueForIndex<S>(value, enumOptions, emptyValue))
  }, [emptyValue, enumOptions, id, onFocus, value])

  const _onBlur = useCallback(() => {
    onBlur(id, enumOptionsValueForIndex<S>(value, enumOptions, emptyValue))
  }, [emptyValue, enumOptions, id, onBlur, value])

  const triggerProps = useMemo(
    () => ({
      id,
      onFocus: _onFocus,
      onBlur: _onBlur,
      autoFocus: autofocus,
      'data-value':
        singleSelectedIndex !== null && singleSelectedIndex !== undefined
          ? String(singleSelectedIndex)
          : undefined,
    }),
    [_onFocus, _onBlur, autofocus, id, singleSelectedIndex],
  )

  return (
    <Select
      multiple={multiple}
      options={items}
      value={multiple ? multipleValue : (singleSelectedIndex ?? null)}
      onValueChange={handleValueChange}
      disabled={disabled || readonly}
      clearable={clearable}
      onClear={handleClear}
      placeholder={placeholder ?? (optionsPlaceholder as string)}
      triggerProps={triggerProps}
    />
  )
}
