'use client'

import { useCallback, useMemo } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { CustomControlProps } from '#ui/form/json-form'

import { abortableContext } from '#cms/apollo/abortable-context.js'
import { useEditedItemId } from '#cms/collections/collection-item-context.js'
import { ITEM_STATUS_LABELS } from '#cms/collections/item-status.js'
import { referencedItemLabel } from '#cms/collections/item-title.js'
import { ItemReferenceOptionsQuery } from '#cms/collections/operations.js'
import { AsyncCombobox } from '#ui/form/combobox'

import type { ItemReferenceValue } from '../reference/types.js'

import { itemReference } from '../reference/helpers.js'

const PAGE_SIZE = 20
const NO_REFERENCES: ItemReferenceValue[] = []

interface ItemControlOptions extends Record<string, unknown> {
  collection: string
  /** How many items a list may hold; other options are disabled once it does. */
  maxItems?: number
}

type ItemControlProps<T> = CustomControlProps<T, ItemControlOptions>

type Selection = string | string[] | null

/** Searches and labels a collection's drafts as the signed-in editor; ids that resolve to nothing read as missing. */
function useItemOptions(collection: string) {
  const client = useApolloClient()
  const intl = useIntl()
  const editedId = useEditedItemId(collection)

  const query = useCallback(
    async (
      variables: { search?: string | null; filter?: unknown; first: number },
      signal: AbortSignal,
    ) => {
      const { data } = await client.query({
        query: ItemReferenceOptionsQuery,
        variables: { collection, ...variables },
        fetchPolicy: 'no-cache',
        context: abortableContext(signal),
      })
      return (data?.collectionItemsList ?? []).flatMap((row) =>
        row
          ? [
              {
                value: row.rowId,
                label: referencedItemLabel(intl, row.draftTitle),
                description: intl.formatMessage(
                  ITEM_STATUS_LABELS[row.status ?? 'draft'],
                ),
              },
            ]
          : [],
      )
    },
    [client, collection, intl],
  )

  const search = useCallback(
    async (term: string, signal: AbortSignal) =>
      (
        await query({ search: term.trim() || null, first: PAGE_SIZE }, signal)
      ).filter((option) => option.value !== editedId),
    [query, editedId],
  )

  const resolve = useCallback(
    async (ids: string[], signal: AbortSignal) => {
      const found = new Map(
        (
          await query(
            { filter: { $id: { in: ids } }, first: ids.length },
            signal,
          )
        ).map((option) => [option.value, option]),
      )
      return ids.map(
        (id) =>
          found.get(id) ?? {
            value: id,
            label: referencedItemLabel(intl),
          },
      )
    },
    [query, intl],
  )

  return { search, resolve }
}

function ItemCombobox({
  collection,
  value,
  multiple,
  full = false,
  onChange,
  ...rest
}: {
  collection: string
  value: Selection
  multiple: boolean
  /** The list holds as many items as it may: only its own stay pickable. */
  full?: boolean
  onChange: (next: Selection) => void
  id: string
  disabled?: boolean
  readOnly?: boolean
  placeholder?: string
}) {
  const { search: searchItems, resolve } = useItemOptions(collection)
  const search = useCallback(
    async (term: string, signal: AbortSignal) => {
      const found = await searchItems(term, signal)
      return full
        ? found.map((option) => ({
            ...option,
            disabled: ![value].flat().includes(option.value),
          }))
        : found
    },
    [searchItems, full, value],
  )
  const clear = useCallback(
    () => onChange(multiple ? [] : null),
    [onChange, multiple],
  )
  return (
    <AsyncCombobox
      {...rest}
      search={search}
      resolve={resolve}
      value={value}
      onValueChange={onChange}
      multiple={multiple}
      clearable
      onClear={clear}
      minChars={0}
      debounce={250}
    />
  )
}

/** Picks one item of the field's collection. */
export function ItemReferenceControl({
  value,
  onChange,
  options,
  id,
  disabled,
  readOnly,
  placeholder,
}: ItemControlProps<ItemReferenceValue | null>) {
  const collection = options?.collection ?? ''
  const handleChange = useCallback(
    (next: Selection) =>
      onChange(
        typeof next === 'string' ? itemReference(collection, next) : null,
      ),
    [onChange, collection],
  )
  return (
    <ItemCombobox
      collection={collection}
      value={value?.id ?? null}
      multiple={false}
      onChange={handleChange}
      id={id}
      disabled={disabled}
      readOnly={readOnly}
      placeholder={placeholder}
    />
  )
}

/** Picks items of the field's collection, in order. */
export function ItemReferenceListControl({
  value,
  onChange,
  options,
  id,
  disabled,
  readOnly,
  placeholder,
}: ItemControlProps<ItemReferenceValue[]>) {
  const collection = options?.collection ?? ''
  const ids = useMemo(
    () => (value ?? NO_REFERENCES).map((entry) => entry.id),
    [value],
  )
  const maxItems = options?.maxItems
  const handleChange = useCallback(
    (next: Selection) =>
      onChange(
        [next ?? []]
          .flat()
          .slice(0, maxItems)
          .map((entry) => itemReference(collection, entry)),
      ),
    [onChange, collection, maxItems],
  )
  return (
    <ItemCombobox
      collection={collection}
      value={ids}
      multiple
      full={maxItems !== undefined && ids.length >= maxItems}
      onChange={handleChange}
      id={id}
      disabled={disabled}
      readOnly={readOnly}
      placeholder={placeholder}
    />
  )
}
