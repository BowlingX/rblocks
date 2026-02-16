import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'
import { useCallback } from 'react'
import { ColorPicker } from '@/lib/components/ui/form/color-picker/color-picker'
import type {
  ColorLikeValue,
  ColorPreset,
} from '@/lib/components/ui/form/color-picker/preset-colors'

export function ColorWidget<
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
  onChange,
  onBlur,
  onFocus,
  placeholder,
}: WidgetProps<T, S, F>) {
  const { enumOptions, emptyValue = null } = options

  const presets: ColorPreset[] =
    (options.presets as ColorPreset[] | undefined) ??
    enumOptions?.map(({ value, label }) => ({
      value: String(value) as ColorLikeValue,
      label: String(label),
    })) ??
    []

  const handleChange = useCallback(
    (color: string) => {
      onChange(color)
    },
    [onChange],
  )

  const handleClear = useCallback(() => {
    onChange(emptyValue)
  }, [onChange, emptyValue])

  const handleFocus = useCallback(() => {
    onFocus(id, value)
  }, [id, onFocus, value])

  const handleBlur = useCallback(() => {
    onBlur(id, value)
  }, [id, onBlur, value])

  return (
    <ColorPicker
      id={id}
      value={value ?? undefined}
      onChange={handleChange}
      onBlur={handleBlur}
      onFocus={handleFocus}
      presets={presets}
      presetsOnly
      clearable={!required}
      onClear={handleClear}
      disabled={disabled || readonly}
      placeholder={placeholder}
    />
  )
}
