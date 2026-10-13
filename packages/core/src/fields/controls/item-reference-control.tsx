'use client'

import { useCallback, useMemo } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { CustomControlProps } from '#ui/form/json-form'

import { abortableContext } from '#cms/apollo/abortable-context.js'
import { useEditedItemId } from '#cms/collections/collection-item-context.js'
import { useCollectionVersion } from '#cms/collections/collection-versions.js'
import { ITEM_STATUS_LABELS } from '#cms/collections/item-status.js'
import {
  referencedItemLabel,
  rowPathLabel,
} from '#cms/collections/item-title.js'
import { ItemReferenceOptionsQuery } from '#cms/collections/operations.js'
import { AsyncCombobox } from '#ui/form/combobox'

import type { ItemReferenceValue } from '../reference/types.js'

import { itemReference } from '../reference/helpers.js'
import {
  type ItemPickerMode,
  ItemTreeSelect,
  useItemPickerMode,
} from './item-reference-tree.js'
import {
  type ItemPickerProps,
  selectedIds,
  type Selection,
} from './item-selection.js'

const PAGE_SIZE = 20
const NO_REFERENCES: ItemReferenceValue[] = []

interface ItemControlOptions extends Record<string, unknown> {
  collection: string
  /** How many items a list may hold; other options are disabled once it does. */
  maxItems?: number
}

type ItemControlProps<T> = CustomControlProps<T, ItemControlOptions>

/** Searches and labels a collection's drafts as the signed-in editor; ids that resolve to nothing read as missing. Items of a tree read as their path; the edited item, and in a tree the items below it, are left out. */
function useItemOptions(collection: string, mode: ItemPickerMode) {
  const client = useApolloClient()
  const intl = useIntl()
  const editedId = useEditedItemId(collection)
  const { tree, statuses } = mode

  const query = useCallback(
    async (
      variables: { search?: string | null; filter?: unknown; first: number },
      signal: AbortSignal,
    ) => {
      const { data } = await client.query({
        query: ItemReferenceOptionsQuery,
        variables: { collection, tree, ...variables },
        fetchPolicy: 'no-cache',
        context: abortableContext(signal),
      })
      return (data?.collectionItemsList ?? []).flatMap((row) =>
        row
          ? [
              {
                value: row.rowId,
                label: rowPathLabel(intl, row),
                description: statuses
                  ? intl.formatMessage(
                      ITEM_STATUS_LABELS[row.status ?? 'draft'],
                    )
                  : undefined,
              },
            ]
          : [],
      )
    },
    [client, collection, tree, statuses, intl],
  )

  const search = useCallback(
    async (term: string, signal: AbortSignal) =>
      (
        await query(
          {
            search: term.trim() || null,
            first: PAGE_SIZE,
            filter: tree && editedId ? { $notWithin: editedId } : null,
          },
          signal,
        )
      ).filter((option) => option.value !== editedId),
    [query, tree, editedId],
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
  mode,
  value,
  multiple,
  maxItems,
  onChange,
  ...rest
}: ItemPickerProps & { mode: ItemPickerMode }) {
  const { search, resolve } = useItemOptions(collection, mode)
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
      resolveKey={useCollectionVersion(collection)}
      multiple={multiple}
      maxItems={maxItems}
      clearable
      onClear={clear}
      minChars={0}
      debounce={250}
    />
  )
}

/** Picks items of a collection: from its tree while it is a tree of at most `TREE_PICKER_MAX` items, otherwise through search. */
function ItemPicker(props: ItemPickerProps) {
  const mode = useItemPickerMode(props.collection)
  return mode.asTree ? (
    <ItemTreeSelect {...props} mode={mode} />
  ) : (
    <ItemCombobox {...props} mode={mode} />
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
    <ItemPicker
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
        selectedIds(next)
          .slice(0, maxItems)
          .map((entry) => itemReference(collection, entry)),
      ),
    [onChange, collection, maxItems],
  )
  return (
    <ItemPicker
      collection={collection}
      value={ids}
      multiple
      maxItems={maxItems}
      onChange={handleChange}
      id={id}
      disabled={disabled}
      readOnly={readOnly}
      placeholder={placeholder}
    />
  )
}
