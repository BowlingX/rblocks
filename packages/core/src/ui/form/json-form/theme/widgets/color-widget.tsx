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

function colorPresets({
  presets,
  enumOptions,
}: {
  presets?: unknown
  enumOptions?: { value: unknown; label: string }[]
}) {
  return (
    (presets as ColorPreset[] | undefined) ??
    enumOptions?.map(({ value, label }) => ({
      value: String(value) as ColorLikeValue,
      label: String(label),
    })) ??
    []
  )
}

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
  const { presetsOnly = true } = options
  const emptyValue = resolveEmptyValue(options.emptyValue)
  const format = options['format'] as ColorPickerInputProps['format']
  const clearable = 'emptyValue' in options
  const presets = useMemo(() => colorPresets(options), [options])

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
