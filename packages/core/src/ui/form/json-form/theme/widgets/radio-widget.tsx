import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'
import { useCallback, useMemo } from 'react'
import { RadioSegmentButtons } from '#ui/form/radio-segment-buttons'
import { resolveEmptyValue } from '../widget-utils'

/**
 * RadioWidget using RadioSegmentButtons for a segmented control appearance.
 * Used for enum fields with a small number of options.
 */
export function RadioWidget<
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
}: WidgetProps<T, S, F>) {
  const { enumOptions, emptyValue: emptyValueDescriptor } = options
  const emptyValue = resolveEmptyValue(emptyValueDescriptor)

  const items = useMemo(
    () =>
      enumOptions?.map(({ value, label }) => ({
        value: String(value),
        label,
      })) || [],
    [enumOptions],
  )

  const handleChange = useCallback(
    (selectedValue: string) => {
      // Find the option by comparing stringified values to handle type coercion correctly
      const option = enumOptions?.find(
        (opt) => String(opt.value) === selectedValue,
      )
      onChange(option?.value ?? emptyValue)
    },
    [enumOptions, emptyValue, onChange],
  )

  const handleFocus = useCallback(() => {
    onFocus(id, value)
  }, [id, onFocus, value])

  const handleBlur = useCallback(() => {
    onBlur(id, value)
  }, [id, onBlur, value])

  // Find the current value's index
  const currentValue = useMemo(() => {
    if (value === undefined || value === null || value === emptyValue)
      return null
    const index = enumOptions?.findIndex((opt) => opt.value === value)
    return index !== undefined && index >= 0
      ? String(enumOptions?.[index].value)
      : null
  }, [value, enumOptions, emptyValue])

  return (
    <RadioSegmentButtons
      options={items}
      value={currentValue}
      onValueChange={handleChange}
      disabled={disabled || readonly}
      onFocus={handleFocus}
      onBlur={handleBlur}
    />
  )
}
