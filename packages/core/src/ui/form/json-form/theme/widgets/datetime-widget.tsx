import { type ChangeEvent, useCallback, useMemo } from 'react'

import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import type { EmptyValue } from '#ui/form/json-form/json-schema'

import { Input } from '#ui/form/input'
import { useWidgetFocusHandlers } from '#ui/form/json-form/theme/widget-hooks.js'
import { resolveEmptyValue } from '#ui/form/json-form/theme/widget-utils.js'
import {
  dateTimeLocalInputToIso,
  isoToDateInput,
  isoToDateTimeLocalInput,
} from '#utils/format-datetime.js'

const formats = {
  date: {
    display: isoToDateInput,
    serialize: (value: string) => value || undefined,
  },
  'datetime-local': {
    display: isoToDateTimeLocalInput,
    serialize: (value: string) => dateTimeLocalInputToIso(value) ?? undefined,
  },
}

/** `minDate` and `maxDate` in the input's own format. */
function useDateBounds(
  format: (typeof formats)[keyof typeof formats],
  options: Record<string, unknown>,
) {
  const minDate = options['minDate'] as string | undefined
  const maxDate = options['maxDate'] as string | undefined
  return useMemo(
    () => ({
      min: format.display(minDate) || undefined,
      max: format.display(maxDate) || undefined,
    }),
    [format, minDate, maxDate],
  )
}

function TemporalWidget<
  T,
  S extends StrictRJSFSchema,
  F extends FormContextType,
>({
  id,
  disabled,
  readonly,
  value,
  onChange,
  onBlur,
  onFocus,
  placeholder,
  options,
  type,
}: WidgetProps<T, S, F> & { type: keyof typeof formats }) {
  const format = formats[type]
  const emptyValue = resolveEmptyValue(
    options['emptyValue'] as EmptyValue | undefined,
  )
  const clear = useCallback(() => onChange(emptyValue), [onChange, emptyValue])
  const change = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      onChange(format.serialize(event.target.value) ?? emptyValue)
    },
    [format, onChange, emptyValue],
  )
  const { handleFocus, handleBlur } = useWidgetFocusHandlers(
    id,
    value,
    onFocus,
    onBlur,
  )
  const inputValue = useMemo(
    () => format.display(value as string | null | undefined),
    [format, value],
  )
  const bounds = useDateBounds(format, options)
  return (
    <Input
      id={id}
      type={type}
      value={inputValue}
      onChange={change}
      onFocus={handleFocus}
      onBlur={handleBlur}
      disabled={disabled}
      readOnly={readonly}
      placeholder={placeholder}
      min={bounds.min}
      max={bounds.max}
      clearable={options['clearable'] === true}
      onClear={clear}
    />
  )
}

/** A local date/time input serialized to an ISO instant. */
export function DatetimeWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: WidgetProps<T, S, F>) {
  return <TemporalWidget {...props} type="datetime-local" />
}

/** A calendar date, without a time component. */
export function DateWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: WidgetProps<T, S, F>) {
  return <TemporalWidget {...props} type="date" />
}
