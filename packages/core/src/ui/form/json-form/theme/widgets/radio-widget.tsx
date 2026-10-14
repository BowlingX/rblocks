import { useCallback, useMemo } from 'react'

import type {
  EnumOptionsType,
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import { Field } from '#ui/form/field'
import { useFieldHeader } from '#ui/form/json-form/theme/field-header-context.jsx'
import { useWidgetFocusHandlers } from '#ui/form/json-form/theme/widget-hooks.js'
import { resolveEmptyValue } from '#ui/form/json-form/theme/widget-utils.js'
import {
  FIELD_ITEM_LABEL_ELEMENT,
  RadioSegmentButtons,
} from '#ui/form/radio-segment-buttons'

function selectedOptionValue<S extends StrictRJSFSchema>(
  enumOptions: EnumOptionsType<S>[] | undefined,
  value: unknown,
) {
  if (value == null) return null
  return enumOptions?.some((opt) => opt.value === value) ? String(value) : null
}

function useRadioSelection<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>({ options, value, onChange }: WidgetProps<T, S, F>) {
  const { enumOptions } = options
  const emptyValue = resolveEmptyValue(options['emptyValue'])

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

  const currentValue = useMemo(
    () => selectedOptionValue(enumOptions, value),
    [enumOptions, value],
  )

  return { items, handleChange, currentValue }
}

/**
 * RadioWidget using RadioSegmentButtons for a segmented control appearance.
 * Used for enum fields with a small number of options.
 */
export function RadioWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: WidgetProps<T, S, F>) {
  const {
    id,
    value,
    onFocus,
    onBlur,
    disabled,
    readonly,
    label,
    rawErrors,
    schema,
    name,
  } = props
  const { items, handleChange, currentValue } = useRadioSelection(props)
  const { handleFocus, handleBlur } = useWidgetFocusHandlers(
    id,
    value,
    onFocus,
    onBlur,
  )
  const labelProps = useMemo(() => ({ id, htmlFor: undefined }), [id])
  const { suffix, labelPosition } = useFieldHeader()

  return (
    <Field
      helperText={schema.description}
      labelProps={labelProps}
      error={rawErrors?.[0] ?? null}
      label={label}
      name={name}
      suffix={suffix}
      labelPosition={labelPosition}
    >
      <RadioSegmentButtons
        renderLabelElement={FIELD_ITEM_LABEL_ELEMENT}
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
