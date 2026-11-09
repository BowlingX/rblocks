import { useCallback } from 'react'

import {
  type FormContextType,
  type RJSFSchema,
  type StrictRJSFSchema,
  type WidgetProps,
  getSchemaType,
  rangeSpec,
} from '@rjsf/utils'

import type { EmptyValue } from '#ui/form/json-form/json-schema'

import { useWidgetFocusHandlers } from '#ui/form/json-form/theme/widget-hooks.js'
import { resolveEmptyValue } from '#ui/form/json-form/theme/widget-utils.js'
import { Slider } from '#ui/form/slider'

/** A schema without bounds gets a track of this many units, which is also the number of steps when it has no step. */
const DEFAULT_SPAN = 100

/** The track's bounds and step: `multipleOf`, else 1 for integers, else a hundredth of the range. */
function sliderRange(schema: StrictRJSFSchema) {
  const { min = 0, max = min + DEFAULT_SPAN, step } = rangeSpec(schema)
  const integer = getSchemaType(schema) === 'integer'
  return { min, max, step: step ?? (integer ? 1 : (max - min) / DEFAULT_SPAN) }
}

/** `field.number({ widget: 'slider' })`, between the schema's `minimum` and `maximum`. */
export function SliderWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  value,
  schema,
  options,
  placeholder,
  disabled,
  readonly,
  onChange,
  onBlur,
  onFocus,
}: WidgetProps<T, S, F>) {
  const { min, max, step } = sliderRange(schema)
  const emptyValue = resolveEmptyValue(
    options['emptyValue'] as EmptyValue | undefined,
  )
  const { handleFocus, handleBlur } = useWidgetFocusHandlers(
    id,
    value,
    onFocus,
    onBlur,
  )
  const clear = useCallback(() => onChange(emptyValue), [onChange, emptyValue])
  return (
    <Slider
      id={id}
      value={typeof value === 'number' ? value : null}
      min={min}
      max={max}
      step={step}
      unit={options['unit'] as string | undefined}
      placeholder={placeholder}
      disabled={disabled}
      readOnly={readonly}
      clearable={'emptyValue' in options}
      onValueChange={onChange}
      onClear={clear}
      onFocus={handleFocus}
      onBlur={handleBlur}
    />
  )
}
