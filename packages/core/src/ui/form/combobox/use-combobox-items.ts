'use client'

import { useMemo } from 'react'

import {
  Combobox as BaseCombobox,
  type ComboboxPrimitiveValue,
} from '@base-ui/react/combobox'

import { flattenOptions, isOptionGroup } from '#ui/form/options.js'

import type { ComboboxOption, ComboboxOptions } from './types.js'

import { type CreatableEntry, toBaseUIGroups } from './option-utils.js'

const getValue = <V>(item: ComboboxOption<V>) => item.value
const getLabel = <V>(item: ComboboxOption<V>) => item.label

export function useComboboxItems<Value extends ComboboxPrimitiveValue>(
  options: readonly ComboboxOptions<Value>[],
  creatable: boolean | undefined,
  query: string,
) {
  const flatItems = useMemo(() => flattenOptions(options), [options])

  const creatableItems = useMemo(() => {
    if (!creatable) return null
    const trimmed = query.trim()
    const lowered = trimmed.toLowerCase()
    const hasExact = flatItems.some(
      (item) => item.label.toLowerCase() === lowered,
    )
    if (!trimmed || hasExact) return flatItems
    const entry: CreatableEntry<Value> = {
      value: trimmed as Value,
      label: trimmed,
      creatable: true,
    }
    return [...flatItems, entry]
  }, [creatable, query, flatItems])

  const groupedItems = useMemo(
    () =>
      !creatable && options.some((o) => isOptionGroup(o))
        ? toBaseUIGroups(options)
        : null,
    [options, creatable],
  )

  const items = useMemo(
    () =>
      BaseCombobox.createItems(creatableItems ?? groupedItems ?? flatItems, {
        getValue,
        getLabel,
      }),
    [creatableItems, groupedItems, flatItems],
  )

  return { flatItems, grouped: groupedItems !== null, items }
}
