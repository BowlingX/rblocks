'use client'

import { type ChangeEvent, type ReactNode, useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import { Spinner } from '#ui/spinner'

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
  /** Debounce delay in ms for search requests */
  debounce?: number
  /** Minimum characters before search is triggered */
  minChars?: number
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
  debounce = 300,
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

  const statusMessage: ReactNode = loading ? (
    <>
      <Spinner size="sm" />
      <span>{intl.formatMessage(messages.searching)}</span>
    </>
  ) : searchFailed || resolveFailed ? (
    intl.formatMessage(messages.loadOptionsFailed)
  ) : !hasSearched && !hasItems ? (
    intl.formatMessage(messages.startTypingToSearch)
  ) : null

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
      inputProps={mergedInputProps}
      className={className}
    />
  )
}
