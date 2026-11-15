'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import type {
  FormContextType,
  RJSFSchema,
  StrictRJSFSchema,
  WidgetProps,
} from '@rjsf/utils'

import { useIntl } from 'react-intl'

import type { LookupHandle } from '#cms/lookups'
import type { LookupOption, LookupPrimitive } from '#schema'
import type { ComboboxOption } from '#ui/form/combobox'
import type { EmptyValue } from '#ui/form/json-form/json-schema'
import type { StaticDataSourceNode } from '#ui/tree/adapters'

import { lookupValueKey } from '#schema/lookup-options.js'
import { AsyncCombobox, OptionImage } from '#ui/form/combobox'
import { messages } from '#ui/form/combobox/combobox.lang.js'
import { useLookup } from '#ui/form/json-form/theme/lookup-context.jsx'
import { resolveEmptyValue } from '#ui/form/json-form/theme/widget-utils.js'
import { TreeSelect } from '#ui/form/tree-select'

import {
  createLookupTreeSource,
  isLookupNodeSelectable,
  lookupNodeImage,
  lookupValueOf,
} from './lookup-tree-source.js'
import styles from './lookup-widget.module.css'

type Selection = LookupPrimitive | LookupPrimitive[] | null

interface LookupInputProps {
  handle: LookupHandle
  id: string
  value: unknown
  multiple: boolean
  disabled: boolean
  readOnly: boolean
  placeholder: string | undefined
  clearable: boolean
  emptyValue: unknown
  onChange: (value: unknown) => void
}

const NO_OPTIONS: readonly LookupOption[] = []
const NO_VALUES: unknown[] = []

function toComboboxOptions(
  options: readonly LookupOption[],
): ComboboxOption<LookupPrimitive>[] {
  return options.map((option) => ({
    value: option.value as LookupPrimitive,
    label: option.label,
    description: option.description,
    image: option.image,
    disabled: option.selectable === false,
  }))
}

function LookupCombobox({
  handle,
  value,
  multiple,
  clearable,
  emptyValue,
  onChange,
  ...rest
}: LookupInputProps & { searchPrompt?: string }) {
  const search = useCallback(
    async (query: string, signal: AbortSignal) =>
      toComboboxOptions(await handle.search(query, signal)),
    [handle],
  )
  const resolve = useCallback(
    async (values: LookupPrimitive[], signal: AbortSignal) =>
      toComboboxOptions(await handle.resolve(values, signal)),
    [handle],
  )
  const handleChange = useCallback(
    (next: Selection) => onChange(next ?? emptyValue),
    [onChange, emptyValue],
  )
  const handleClear = useCallback(
    () => onChange(multiple ? [] : emptyValue),
    [onChange, multiple, emptyValue],
  )
  const listed = handle.mode !== 'search'

  return (
    <AsyncCombobox
      {...rest}
      search={search}
      resolve={resolve}
      value={(multiple ? (value ?? NO_VALUES) : (value ?? null)) as Selection}
      onValueChange={handleChange}
      multiple={multiple}
      clearable={clearable}
      onClear={handleClear}
      minChars={listed ? 0 : 1}
      debounce={listed ? 0 : 250}
    />
  )
}

function useLookupList(handle: LookupHandle) {
  const [loaded, setLoaded] = useState<{
    handle: LookupHandle
    options: readonly LookupOption[]
  } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const settle = (options: readonly LookupOption[]) => {
      if (!controller.signal.aborted) setLoaded({ handle, options })
    }
    handle.search('', controller.signal).then(settle, () => settle(NO_OPTIONS))
    return () => controller.abort()
  }, [handle])

  const current = loaded?.handle === handle ? loaded.options : undefined
  return { options: current ?? NO_OPTIONS, loading: current === undefined }
}

const getNodeLabel = (node: StaticDataSourceNode) => node.label

function getNodeIcon(node: StaticDataSourceNode) {
  const image = lookupNodeImage(node)
  return image ? <OptionImage src={image} className={styles['image']} /> : null
}

function LookupTreeSelect({
  handle,
  value,
  multiple,
  emptyValue,
  onChange,
  ...rest
}: LookupInputProps) {
  const intl = useIntl()
  const { options, loading } = useLookupList(handle)
  const tree = useMemo(() => createLookupTreeSource(options), [options])
  const selectedKeys = useMemo(
    () =>
      multiple
        ? ((value ?? NO_VALUES) as unknown[]).map((v) => lookupValueKey(v))
        : [],
    [value, multiple],
  )

  const getMissingNodeLabel = useCallback(
    (key: string) =>
      loading
        ? intl.formatMessage(messages.resolving)
        : String(lookupValueOf(key)),
    [loading, intl],
  )
  const handleSingle = useCallback(
    (key: string | null) =>
      onChange(key === null ? emptyValue : lookupValueOf(key)),
    [onChange, emptyValue],
  )
  const handleMultiple = useCallback(
    (keys: string[]) => onChange(keys.map((key) => lookupValueOf(key))),
    [onChange],
  )
  const common = {
    ...rest,
    dataSource: tree.source,
    defaultExpandedIds: tree.expandedIds,
    getNodeLabel,
    getNodeIcon,
    getMissingNodeLabel,
    isNodeSelectable: isLookupNodeSelectable,
    loading,
  }

  return multiple ? (
    <TreeSelect
      {...common}
      multiple
      selectionMode="independent"
      value={selectedKeys}
      onValueChange={handleMultiple}
    />
  ) : (
    <TreeSelect
      {...common}
      value={value == null ? null : lookupValueKey(value)}
      onValueChange={handleSingle}
    />
  )
}

/** Picks values from a lookup: a searchable combobox, or a tree for tree lookups. */
export function LookupWidget<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>({
  id,
  value,
  multiple,
  disabled,
  readonly,
  placeholder,
  options,
  onChange,
}: WidgetProps<T, S, F>) {
  const handle = useLookup(options)
  if (!handle) return null

  const props: LookupInputProps = {
    handle,
    id,
    value,
    multiple: Boolean(multiple),
    disabled: Boolean(disabled),
    readOnly: Boolean(readonly),
    placeholder,
    clearable: Boolean(multiple) || 'emptyValue' in options,
    emptyValue: resolveEmptyValue(
      options['emptyValue'] as EmptyValue | undefined,
    ),
    onChange,
  }
  return handle.mode === 'tree' ? (
    <LookupTreeSelect {...props} />
  ) : (
    <LookupCombobox
      {...props}
      searchPrompt={options['searchPrompt'] as string | undefined}
    />
  )
}
