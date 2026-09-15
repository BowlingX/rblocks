'use client'

import { type ChangeEvent, type ReactNode, useCallback, useMemo } from 'react'

import { type IntlShape, useIntl } from 'react-intl'

import {
  Combobox,
  type ComboboxOptions,
  type CommonComboboxProps,
} from './combobox.js'
import { messages } from './combobox.lang.js'
import { mergeComboboxOptions } from './option-utils.js'
import { type AsyncResolveFn, useAsyncResolve } from './use-async-resolve.js'
import { type AsyncSearchFn, useAsyncSearch } from './use-async-search.js'

export type { AsyncResolveFn, AsyncSearchFn }

interface AsyncComboboxProps<
  Value,
  Multiple extends boolean | undefined = false,
> extends CommonComboboxProps<Value, Multiple> {
  /** Async function to search for options. Receives the query string and an abort signal. */
  search: AsyncSearchFn<Value>
  /** Async function to resolve initial values into display options. */
  resolve?: AsyncResolveFn<Value>
  /** Quiet time in ms after the last keystroke before a request is sent. */
  debounce?: number
  /** Minimum characters before search is triggered */
  minChars?: number
}

/** The popup's status row, only while there are no items to show. */
function statusMessageFor(
  intl: IntlShape,
  state: {
    hasItems: boolean
    loading: boolean
    failed: boolean
    hasSearched: boolean
  },
): ReactNode {
  if (state.hasItems) return null
  if (state.loading) return intl.formatMessage(messages.searching)
  if (state.failed) return intl.formatMessage(messages.loadOptionsFailed)
  if (state.hasSearched) return null
  return intl.formatMessage(messages.startTypingToSearch)
}

export function AsyncCombobox<
  Value,
  Multiple extends boolean | undefined = false,
>({
  id,
  search,
  resolve,
  placeholder,
  value,
  defaultValue,
  onValueChange,
  multiple,
  disabled,
  readOnly,
  clearable,
  onClear,
  debounce = 150,
  className,
  minChars = 0,
  inputProps,
}: AsyncComboboxProps<Value, Multiple>) {
  const intl = useIntl()

  const {
    options,
    isPending,
    isSearching,
    hasSearched,
    failed: searchFailed,
    handleInputChange,
  } = useAsyncSearch(search, debounce, minChars)
  const { resolved, failed: resolveFailed } = useAsyncResolve(
    resolve,
    value,
    multiple,
  )

  const mergedOptions = mergeComboboxOptions(options, resolved)
  const loading = isPending || isSearching
  const hasItems = mergedOptions.length > 0

  const statusMessage = statusMessageFor(intl, {
    hasItems,
    loading,
    failed: searchFailed || resolveFailed,
    hasSearched,
  })

  const handleInputOnChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) =>
      handleInputChange(e.currentTarget.value),
    [handleInputChange],
  )

  const mergedInputProps = useMemo(
    () => ({
      ...inputProps,
      onChange: handleInputOnChange,
    }),
    [inputProps, handleInputOnChange],
  )

  return (
    <Combobox<ComboboxOptions<Value>, Multiple, Value>
      id={id}
      options={mergedOptions}
      placeholder={placeholder}
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      multiple={multiple}
      disabled={disabled}
      readOnly={readOnly}
      clearable={clearable}
      onClear={onClear}
      statusMessage={statusMessage}
      loading={loading}
      inputProps={mergedInputProps}
      className={className}
    />
  )
}
