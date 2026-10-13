'use client'

import { type ReactNode, useCallback, useMemo } from 'react'

import type { ComboboxPrimitiveValue } from '@base-ui/react/combobox'

import { type IntlShape, useIntl } from 'react-intl'

import type { ComboboxOptions } from './types.js'

import { Combobox, type CommonComboboxProps } from './combobox.js'
import { messages } from './combobox.lang.js'
import { mergeComboboxOptions } from './option-utils.js'
import { type AsyncResolveFn, useAsyncResolve } from './use-async-resolve.js'
import { type AsyncSearchFn, useAsyncSearch } from './use-async-search.js'

export type { AsyncResolveFn, AsyncSearchFn }

interface AsyncComboboxProps<
  Value extends ComboboxPrimitiveValue,
  Multiple extends boolean | undefined = false,
> extends CommonComboboxProps<Value, Multiple> {
  /** Async function to search for options. Receives the query string and an abort signal. */
  search: AsyncSearchFn<Value>
  /** Async function to resolve initial values into display options. */
  resolve?: AsyncResolveFn<Value>
  /** A new key resolves the selected values again. */
  resolveKey?: unknown
  /** Quiet time in ms after the last keystroke before a request is sent. */
  debounce?: number
  /** Minimum characters before search is triggered. Defaults to 1, so an empty input never searches; 0 also loads the unfiltered list when the popup opens. */
  minChars?: number
  /** Shown in the popup before the first search. Defaults to the `startTypingToSearch` UI string. Set to `null` to hide. */
  searchPrompt?: ReactNode
}

/** The popup's status row, only while there are no items to show. */
function statusMessageFor(
  intl: IntlShape,
  state: {
    hasItems: boolean
    loading: boolean
    failed: boolean
    hasSearched: boolean
    searchPrompt: ReactNode
  },
): ReactNode {
  if (state.hasItems) return null
  if (state.loading) return intl.formatMessage(messages.searching)
  if (state.failed) return intl.formatMessage(messages.loadOptionsFailed)
  if (state.hasSearched) return null
  return state.searchPrompt === undefined
    ? intl.formatMessage(messages.startTypingToSearch)
    : state.searchPrompt
}

function useResolvedOptions<
  Value extends ComboboxPrimitiveValue,
  Multiple extends boolean | undefined,
>(
  options: readonly ComboboxOptions<Value>[],
  {
    resolve,
    resolveKey,
    value,
    multiple,
    onValueChange,
  }: Pick<
    AsyncComboboxProps<Value, Multiple>,
    'resolve' | 'resolveKey' | 'value' | 'multiple' | 'onValueChange'
  >,
) {
  const { resolved, pending, failed, remember } = useAsyncResolve(
    resolve,
    value,
    multiple,
    resolveKey,
  )
  const mergedOptions = useMemo(
    () => mergeComboboxOptions(options, resolved),
    [options, resolved],
  )
  const handleValueChange = useCallback(
    (next: Value | Value[] | null) => {
      remember(next, options)
      onValueChange?.(next as never)
    },
    [remember, options, onValueChange],
  )
  return { mergedOptions, resolving: pending, failed, handleValueChange }
}

export function AsyncCombobox<
  Value extends ComboboxPrimitiveValue,
  Multiple extends boolean | undefined = false,
>({
  search,
  debounce = 150,
  minChars = 1,
  searchPrompt,
  placeholder,
  resolve,
  resolveKey,
  value,
  multiple,
  onValueChange,
  ...comboboxProps
}: AsyncComboboxProps<Value, Multiple>) {
  const intl = useIntl()
  const searchState = useAsyncSearch(search, debounce, minChars)
  const { mergedOptions, resolving, failed, handleValueChange } =
    useResolvedOptions(searchState.options, {
      resolve,
      resolveKey,
      value,
      multiple,
      onValueChange,
    })
  const resolvingLabel = intl.formatMessage(messages.resolving)
  const loading = searchState.isPending || searchState.isSearching

  const statusMessage = statusMessageFor(intl, {
    hasItems: mergedOptions.length > 0,
    loading,
    failed: searchState.failed || failed,
    hasSearched: searchState.hasSearched,
    searchPrompt,
  })

  return (
    <Combobox<Value, Multiple>
      {...comboboxProps}
      options={mergedOptions}
      filter={null}
      placeholder={resolving ? resolvingLabel : placeholder}
      unknownValueLabel={resolvingLabel}
      value={value}
      onValueChange={handleValueChange}
      multiple={multiple}
      statusMessage={statusMessage}
      loading={loading}
      onInputValueChange={searchState.handleInputChange}
      onOpenChange={searchState.handleOpenChange}
      onOpenChangeComplete={searchState.handleOpenChangeComplete}
    />
  )
}
