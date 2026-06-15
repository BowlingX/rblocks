'use client'

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react'

import { useIntl } from 'react-intl'

import { Spinner } from '#ui/spinner'

import {
  Combobox,
  type ComboboxOption,
  type ComboboxOptions,
  type CommonComboboxProps,
} from './combobox.js'
import { messages } from './combobox.lang.js'

export type AsyncSearchFn<Value> = (
  query: string,
  signal: AbortSignal,
) => Promise<readonly ComboboxOptions<Value>[]>

export type AsyncResolveFn<Value> = (
  values: Value[],
  signal: AbortSignal,
) => Promise<readonly ComboboxOption<Value>[]>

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
  const [options, setOptions] = useState<readonly ComboboxOptions<Value>[]>([])
  const [resolvedOptions, setResolvedOptions] = useState<
    readonly ComboboxOption<Value>[]
  >([])
  const [isPending, startTransition] = useTransition()
  const [isSearching, setIsSearching] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)
  const [resolveFailed, setResolveFailed] = useState(false)
  const [searchFailed, setSearchFailed] = useState(false)
  const intl = useIntl()
  const abortRef = useRef<AbortController | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const resolveAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const values: Value[] = multiple
      ? (value as Value[]) || []
      : value == null
        ? []
        : [value as Value]

    if (values.length === 0 || !resolve) return

    resolveAbortRef.current?.abort()
    const controller = new AbortController()
    resolveAbortRef.current = controller
    setResolveFailed(false)

    resolve(values, controller.signal)
      .then((resolved) => {
        if (!controller.signal.aborted) {
          setResolvedOptions(resolved)
        }
        return resolved
      })
      .catch(() => {
        if (!controller.signal.aborted) setResolveFailed(true)
      })

    return () => controller.abort()
  }, [resolve, value, multiple])

  const handleInputChange = useCallback(
    (query: string) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current)
      }

      if (query.length < minChars) {
        setOptions([])
        setIsSearching(false)
        setHasSearched(false)
        setSearchFailed(false)
        abortRef.current?.abort()
        return
      }

      setIsSearching(true)
      setSearchFailed(false)

      debounceRef.current = setTimeout(() => {
        abortRef.current?.abort()
        const controller = new AbortController()
        abortRef.current = controller

        startTransition(async () => {
          try {
            const results = await search(query, controller.signal)
            if (!controller.signal.aborted) {
              setOptions(results)
              setHasSearched(true)
            }
          } catch {
            if (!controller.signal.aborted) setSearchFailed(true)
          } finally {
            if (!controller.signal.aborted) {
              setIsSearching(false)
            }
          }
        })
      }, debounce)
    },
    [search, debounce, minChars],
  )

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      resolveAbortRef.current?.abort()
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  const mergedOptions = mergeOptions(options, resolvedOptions)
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
    (e: React.ChangeEvent<HTMLInputElement>) =>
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

function mergeOptions<Value>(
  searchResults: readonly ComboboxOptions<Value>[],
  resolved: readonly ComboboxOption<Value>[],
): readonly ComboboxOptions<Value>[] {
  if (resolved.length === 0) return searchResults
  if (searchResults.length === 0) return resolved

  const searchValues = new Set<Value>()
  for (const opt of searchResults) {
    if ('groupLabel' in opt) {
      for (const o of opt.options) searchValues.add(o.value)
    } else {
      searchValues.add(opt.value)
    }
  }

  const missing = resolved.filter((r) => !searchValues.has(r.value))
  if (missing.length === 0) return searchResults

  return [...missing, ...searchResults]
}
