import { type ReactNode, useCallback, useMemo } from 'react'

import {
  type EnumOptionsType,
  type RJSFSchema,
  type StrictRJSFSchema,
  enumOptionsIndexForValue,
  enumOptionsValueForIndex,
} from '@rjsf/utils'

import {
  buildEnumItems,
  resolveEmptyValue,
} from '#ui/form/json-form/theme/widget-utils.js'

const EMPTY_ARRAY: string[] = []

type FocusHandler<T> = ((id: string, value: T | undefined) => void) | undefined

export function useWidgetFocusHandlers<T>(
  id: string,
  value: T | undefined,
  onFocus: FocusHandler<T>,
  onBlur: FocusHandler<T>,
) {
  const handleFocus = useCallback(() => {
    onFocus?.(id, value)
  }, [id, onFocus, value])

  const handleBlur = useCallback(() => {
    onBlur?.(id, value)
  }, [id, onBlur, value])

  return { handleFocus, handleBlur }
}

interface EnumSelectionParams<S extends StrictRJSFSchema = RJSFSchema> {
  enumOptions: EnumOptionsType<S>[] | undefined
  enumDisabled: unknown[] | undefined
  options: Record<string, unknown>
  value: unknown
  defaultValue?: unknown
  multiple: boolean | undefined
  /** Gives a `null` option an index like any other, selected by a `null` value. */
  indexNullOption?: boolean
  onChange: (value: unknown) => void
}

export function useEnumSelectionWidget<
  S extends StrictRJSFSchema = RJSFSchema,
>({
  enumOptions,
  enumDisabled,
  options,
  value,
  defaultValue,
  multiple,
  indexNullOption,
  onChange,
}: EnumSelectionParams<S>) {
  const emptyValue = resolveEmptyValue(
    options['emptyValue'] as Parameters<typeof resolveEmptyValue>[0],
  )
  const clearable = 'emptyValue' in options

  const handleClear = useCallback(() => {
    onChange(emptyValue)
  }, [onChange, emptyValue])

  const descriptions = options['enumDescriptions'] as
    | readonly ReactNode[]
    | undefined
  const items = useMemo(
    () =>
      buildEnumItems<S>(
        enumOptions,
        enumDisabled,
        multiple,
        indexNullOption,
        descriptions,
      ),
    [enumOptions, enumDisabled, multiple, indexNullOption, descriptions],
  )

  const handleValueChange = useCallback(
    (selectedValue: string | string[] | null) => {
      if (selectedValue == null) {
        onChange(emptyValue)
      } else if (multiple) {
        onChange(selectedValue)
      } else {
        onChange(
          enumOptionsValueForIndex<S>(selectedValue, enumOptions, emptyValue),
        )
      }
    },
    [onChange, emptyValue, enumOptions, multiple],
  )

  const singleSelectedIndex = multiple
    ? null
    : (enumOptionsIndexForValue<S>(
        indexNullOption ? value : (value ?? defaultValue),
        enumOptions,
        multiple,
      ) ?? null)

  const multipleValue = multiple
    ? ((value ?? defaultValue ?? EMPTY_ARRAY) as string[])
    : EMPTY_ARRAY

  return {
    emptyValue,
    clearable,
    handleClear,
    items,
    handleValueChange,
    singleSelectedIndex,
    multipleValue,
  }
}
