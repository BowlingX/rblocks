import { useCallback, useMemo } from 'react'

import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import {
  ColorPickerInput,
  type ColorLikeValue,
  type ColorPickerInputProps,
  type ColorPreset,
} from '#ui/form/color-picker'
import { useWidgetFocusHandlers } from '#ui/form/json-form/theme/widget-hooks.js'
import { resolveEmptyValue } from '#ui/form/json-form/theme/widget-utils.js'

export function ColorWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  options,
  disabled,
  readonly,
  value,
  onChange,
  onBlur,
  onFocus,
  placeholder,
}: WidgetProps<T, S, F>) {
  const {
    enumOptions,
    emptyValue: emptyValueDescriptor,
    presetsOnly = true,
  } = options
  const emptyValue = resolveEmptyValue(emptyValueDescriptor)
  const format = options['format'] as ColorPickerInputProps['format']

  const clearable = 'emptyValue' in options
  const presets = useMemo<ColorPreset[]>(
    () =>
      (options['presets'] as ColorPreset[] | undefined) ??
      enumOptions?.map(({ value: v, label: l }) => ({
        value: String(v) as ColorLikeValue,
        label: String(l),
      })) ??
      [],
    [options, enumOptions],
  )

  const handleValueChange = useCallback(
    (color: string) => {
      onChange(color || emptyValue)
    },
    [onChange, emptyValue],
  )

  const { handleFocus, handleBlur } = useWidgetFocusHandlers(
    id,
    value,
    onFocus,
    onBlur,
  )

  return (
    <ColorPickerInput
      id={id}
      value={value ?? ''}
      presets={presets}
      presetsOnly={presetsOnly}
      format={format}
      clearable={clearable}
      disabled={disabled}
      readOnly={readonly}
      placeholder={placeholder}
      onValueChange={handleValueChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
    />
  )
}
