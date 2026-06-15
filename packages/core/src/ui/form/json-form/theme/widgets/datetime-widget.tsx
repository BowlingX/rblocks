import { type ChangeEvent, useCallback, useMemo } from 'react'

import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import { Input } from '#ui/form/input'
import { useWidgetFocusHandlers } from '#ui/form/json-form/theme/widget-hooks.js'
import {
  dateTimeLocalInputToIso,
  isoToDateInput,
  isoToDateTimeLocalInput,
} from '#utils/format-datetime.js'

/**
 * DatetimeWidget renders a `datetime-local` input and serialises to ISO
 * strings on change. Use `meta.widget = 'datetime'` to opt in.
 */
export function DatetimeWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  disabled,
  readonly,
  value,
  onChange,
  onBlur,
  onFocus,
  placeholder,
}: WidgetProps<T, S, F>) {
  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      onChange(dateTimeLocalInputToIso(e.target.value) ?? undefined)
    },
    [onChange],
  )

  const { handleFocus, handleBlur } = useWidgetFocusHandlers(
    id,
    value,
    onFocus,
    onBlur,
  )

  const inputValue = useMemo(
    () => isoToDateTimeLocalInput(value as string | null | undefined),
    [value],
  )

  return (
    <Input
      id={id}
      type="datetime-local"
      value={inputValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      disabled={disabled}
      readOnly={readonly}
      placeholder={placeholder}
    />
  )
}

/**
 * DateWidget renders a `date` input (no time component) and serialises to
 * ISO strings on change. Use `meta.widget = 'date'` to opt in.
 */
export function DateWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  disabled,
  readonly,
  value,
  onChange,
  onBlur,
  onFocus,
  placeholder,
}: WidgetProps<T, S, F>) {
  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      onChange(e.target.value || undefined)
    },
    [onChange],
  )

  const { handleFocus, handleBlur } = useWidgetFocusHandlers(
    id,
    value,
    onFocus,
    onBlur,
  )

  const inputValue = useMemo(
    () => isoToDateInput(value as string | null | undefined),
    [value],
  )

  return (
    <Input
      id={id}
      type="date"
      value={inputValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      disabled={disabled}
      readOnly={readonly}
      placeholder={placeholder}
    />
  )
}
