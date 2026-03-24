import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'
import { useCallback } from 'react'
import type { ColorLikeValue, ColorPreset } from '#ui/form/color-picker'
import { ColorPickerInput } from '#ui/form/color-picker'
import { ConditionalFormPopover } from '#ui/popover'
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

  const clearable = 'emptyValue' in options
  const presets: ColorPreset[] =
    (options['presets'] as ColorPreset[] | undefined) ??
    enumOptions?.map(({ value, label }) => ({
      value: String(value) as ColorLikeValue,
      label: String(label),
    })) ??
    []

  const handleValueChange = useCallback(
    (color: string) => {
      onChange(color || emptyValue)
    },
    [onChange, emptyValue],
  )

  const handleFocus = useCallback(() => {
    onFocus(id, value)
  }, [id, onFocus, value])

  const handleBlur = useCallback(() => {
    onBlur(id, value)
  }, [id, onBlur, value])

  return (
    <ColorPickerInput
      id={id}
      value={value ?? ''}
      presets={presets}
      presetsOnly={presetsOnly}
      clearable={clearable}
      disabled={disabled || readonly}
      placeholder={placeholder}
      onValueChange={handleValueChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      renderPopover={<ConditionalFormPopover fieldId={id} nativeButton />}
    />
  )
}
