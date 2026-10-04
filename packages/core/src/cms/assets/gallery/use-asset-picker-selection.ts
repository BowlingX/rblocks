'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'
import type { RowSelectionState } from '#ui/data-grid'

import {
  type AssetGalleryPickerConfig,
  type AssetGridSelection,
  makeIsSelectable,
} from './gallery-selection.js'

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

/** Selection state of a picker gallery: the grid selection, the chosen items across folders and the confirm handlers. */
export function useAssetPickerSelection(
  picker: AssetGalleryPickerConfig | undefined,
  items: readonly Item[],
) {
  const maxSelectable = picker?.maxSelectable
  const disabledAssetIds = picker?.disabledAssetIds
  const onConfirm = picker?.onConfirm
  const isSelectable = useMemo(
    () => makeIsSelectable(disabledAssetIds),
    [disabledAssetIds],
  )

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

  const pickSingle = useCallback(
    (item: Item) => onConfirm?.([item]),
    [onConfirm],
  )
  const confirmMulti = useCallback(
    () => onConfirm?.(selectedItems),
    [onConfirm, selectedItems],
  )

  const mode = picker?.mode
  const atCap = maxSelectable != null && selectedItems.length >= maxSelectable
  const selection = useMemo<AssetGridSelection | undefined>(() => {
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

  return {
    selection,
    selectedCount: selectedItems.length,
    pickSingle: mode === 'single' ? pickSingle : undefined,
    confirmMulti,
  }
}
