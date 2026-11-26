'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { compact } from 'es-toolkit'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'
import type { RowSelectionState } from '#ui/data-grid'

import {
  type AssetGalleryPickerConfig,
  type AssetGridSelection,
  galleryItemAssetId,
  makeIsSelectable,
} from './gallery-selection.js'
import { LiveAssetIdsQuery } from './operations.js'

type Item = AssetGalleryItemFragment

function toRowSelection(items: readonly Item[]) {
  const map: RowSelectionState = {}
  for (const item of items) map[item.rowId] = true
  return map
}

function mergeSelection(
  prev: Item[],
  visible: readonly Item[],
  next: RowSelectionState,
  maxSelectable: number | undefined,
) {
  const byId = new Map(prev.map((item) => [item.rowId, item]))
  for (const item of visible) {
    if (next[item.rowId]) byId.set(item.rowId, item)
  }
  const merged = [...byId.values()].filter((item) => next[item.rowId])
  return maxSelectable != null && merged.length > maxSelectable ? prev : merged
}

/** The selection with a freshly uploaded item ticked, unless it is already in or the cap is reached. */
export function withUploaded(prev: Item[], item: Item, maxSelectable?: number) {
  const full = maxSelectable != null && prev.length >= maxSelectable
  if (full || prev.some((selected) => selected.rowId === item.rowId)) {
    return prev
  }
  return [...prev, item]
}

/** The selection without the items whose asset moved to the trash. */
export function withoutTrashed(
  prev: Item[],
  trashedAssetIds: ReadonlySet<string>,
) {
  const kept = prev.filter((item) => {
    const assetId = galleryItemAssetId(item)
    return assetId == null || !trashedAssetIds.has(assetId)
  })
  return kept.length === prev.length ? prev : kept
}

function useChosenItems(
  items: readonly Item[],
  maxSelectable: number | undefined,
) {
  const itemsRef = useRef(items)
  useEffect(() => {
    itemsRef.current = items
  }, [items])

  const [selectedItems, setSelectedItems] = useState<Item[]>([])
  const rowSelection = useMemo(
    () => toRowSelection(selectedItems),
    [selectedItems],
  )
  const onRowSelectionChange = useCallback(
    (next: RowSelectionState) =>
      setSelectedItems((prev) =>
        mergeSelection(prev, itemsRef.current, next, maxSelectable),
      ),
    [maxSelectable],
  )
  return { selectedItems, setSelectedItems, rowSelection, onRowSelectionChange }
}

function useUntickTrashed({
  selectedItems,
  setSelectedItems,
}: ReturnType<typeof useChosenItems>) {
  const client = useApolloClient()
  return useCallback(async () => {
    const ids = compact(selectedItems.map((item) => galleryItemAssetId(item)))
    if (ids.length === 0) return
    const result = await client
      .query({
        query: LiveAssetIdsQuery,
        variables: { ids },
        fetchPolicy: 'no-cache',
      })
      .catch(() => null)
    const assets = result?.data?.assetPreviews
    if (!assets) return
    const live = new Set(assets.map((asset) => asset.rowId))
    const trashed = new Set(ids).difference(live)
    setSelectedItems((prev) => withoutTrashed(prev, trashed))
  }, [client, selectedItems, setSelectedItems])
}

function useGridSelection(
  mode: AssetGalleryPickerConfig['mode'] | undefined,
  isSelectable: ReturnType<typeof makeIsSelectable>,
  maxSelectable: number | undefined,
  chosen: ReturnType<typeof useChosenItems>,
) {
  const { selectedItems, rowSelection, onRowSelectionChange } = chosen
  const atCap = maxSelectable != null && selectedItems.length >= maxSelectable
  return useMemo<AssetGridSelection | undefined>(() => {
    if (!mode) return
    if (mode === 'single') return { mode, isSelectable }
    return {
      mode,
      isSelectable: atCap
        ? (item: Item) =>
            Boolean(rowSelection[item.rowId]) && (isSelectable?.(item) ?? true)
        : isSelectable,
      selectAll: maxSelectable == null,
      rowSelection,
      onRowSelectionChange,
    }
  }, [
    mode,
    isSelectable,
    atCap,
    rowSelection,
    onRowSelectionChange,
    maxSelectable,
  ])
}

/** Selection state of a picker gallery: the grid selection, the chosen items across folders and the confirm handlers. */
export function useAssetPickerSelection(
  picker: AssetGalleryPickerConfig | undefined,
  items: readonly Item[],
) {
  const mode = picker?.mode
  const maxSelectable = picker?.maxSelectable
  const disabledAssetIds = picker?.disabledAssetIds
  const onConfirm = picker?.onConfirm
  const isSelectable = useMemo(
    () => makeIsSelectable(disabledAssetIds),
    [disabledAssetIds],
  )
  const chosen = useChosenItems(items, maxSelectable)
  const { selectedItems, setSelectedItems } = chosen

  const pickSingle = useCallback(
    (item: Item) => onConfirm?.([item]),
    [onConfirm],
  )
  const confirmMulti = useCallback(
    () => onConfirm?.(selectedItems),
    [onConfirm, selectedItems],
  )

  const tickUploaded = useCallback(
    (item: Item) => {
      if (isSelectable && !isSelectable(item)) return
      setSelectedItems((prev) => withUploaded(prev, item, maxSelectable))
    },
    [isSelectable, maxSelectable, setSelectedItems],
  )

  return {
    selection: useGridSelection(mode, isSelectable, maxSelectable, chosen),
    selectedCount: selectedItems.length,
    pickSingle: mode === 'single' ? pickSingle : undefined,
    confirmMulti,
    tickUploaded: mode === 'multi' ? tickUploaded : undefined,
    untickTrashed: useUntickTrashed(chosen),
  }
}
