import { useCallback, useMemo } from 'react'

import { Field as BaseUidField } from '@base-ui/react/field'
import {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import { Field } from '#ui/form/field'
import { useWidgetFocusHandlers } from '#ui/form/json-form/theme/widget-hooks.js'
import { resolveEmptyValue } from '#ui/form/json-form/theme/widget-utils.js'
import { RadioSegmentButtons } from '#ui/form/radio-segment-buttons'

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
  label,
  rawErrors,
  schema,
  onBlur,
  onFocus,
  name,
}: WidgetProps<T, S, F>) {
  const enumOptions = options['enumOptions']
  const emptyValueDescriptor = options['emptyValue']
  const emptyValue = resolveEmptyValue(emptyValueDescriptor)

  const items = useMemo(
    () =>
      enumOptions?.map(({ value: v, label: l }) => ({
        value: String(v),
        label: l,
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

  const { handleFocus, handleBlur } = useWidgetFocusHandlers(
    id,
    value,
    onFocus,
    onBlur,
  )

  // Find the current value's index
  const currentValue = useMemo(() => {
    if (
      value === undefined ||
      value === null ||
      ((emptyValue === null || emptyValue === undefined) &&
        value === emptyValue)
    )
      return null
    const index = enumOptions?.findIndex((opt) => opt.value === value)
    return index !== undefined && index >= 0
      ? String(enumOptions![index]!.value)
      : null
  }, [value, enumOptions, emptyValue])

  const labelProps = useMemo(() => ({ id, htmlFor: undefined }), [id])

  return (
    <Field
      helperText={schema.description}
      labelProps={labelProps}
      error={(rawErrors?.length || 0) > 0 ? rawErrors?.[0] : null}
      label={label}
      name={name}
    >
      <RadioSegmentButtons
        renderLabelElement={
          <BaseUidField.Item
            render={<BaseUidField.Label htmlFor={undefined} />}
          />
        }
        options={items}
        value={currentValue}
        onValueChange={handleChange}
        disabled={disabled || readonly}
        onFocus={handleFocus}
        onBlur={handleBlur}
      />
    </Field>
  )
}
