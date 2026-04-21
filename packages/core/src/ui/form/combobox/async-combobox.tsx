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

import type { Combobox as BaseCombobox } from '@base-ui/react/combobox'

import { Spinner } from '#ui/spinner'

import {
  Combobox,
  type ComboboxOption,
  type ComboboxOptions,
} from './combobox.js'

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
> {
  id?: string
  /** Async function to search for options. Receives the query string and an abort signal. */
  search: AsyncSearchFn<Value>
  /** Async function to resolve initial values into display options. */
  resolve?: AsyncResolveFn<Value>
  placeholder?: string
  value?: Multiple extends true ? Value[] : Value | null
  defaultValue?: Multiple extends true ? Value[] : Value
  onValueChange?: Multiple extends true
    ? (value: Value[]) => void
    : (value: Value) => void
  multiple?: Multiple & boolean
  disabled?: boolean
  readOnly?: boolean
  clearable?: boolean
  onClear?: () => void
  /** Debounce delay in ms for search requests */
  debounce?: number
  className?: string
  /** Minimum characters before search is triggered */
  minChars?: number
  /** Props forwarded to the input element */
  inputProps?: React.ComponentProps<typeof BaseCombobox.Input>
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
  const abortRef = useRef<AbortController | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const resolveAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const values: Value[] = multiple
      ? (value as Value[]) || []
      : value != null
        ? [value as Value]
        : []

    if (values.length === 0 || !resolve) return

    resolveAbortRef.current?.abort()
    const controller = new AbortController()
    resolveAbortRef.current = controller

    resolve(values, controller.signal)
      .then((resolved) => {
        if (!controller.signal.aborted) {
          setResolvedOptions(resolved)
        }
        return resolved
      })
      .catch(() => {})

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
        abortRef.current?.abort()
        return
      }

      setIsSearching(true)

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
            // ignore aborted requests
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
      <span>Searching…</span>
    </>
  ) : !hasSearched && !hasItems ? (
    'Start typing to search'
  ) : null

  const emptyMessage = loading ? null : 'No results'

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
      emptyMessage={emptyMessage}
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
