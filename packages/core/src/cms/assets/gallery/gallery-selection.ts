import type { RowSelectionState } from '@tanstack/react-table'

import type { AssetKind } from '#cms/assets'
import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { useFragment as readFragment } from '#gql/fragment-masking.js'

import { AssetGalleryAssetFragment } from './operations.js'

export type AssetSelectionMode = 'single' | 'multi'

export interface AssetGalleryPickerConfig {
  mode: AssetSelectionMode
  /** Restrict selectable assets to these kinds; others are disabled. */
  accept?: AssetKind[]
  /**
   * How many assets may still be selected in this picking session (multi
   * mode). Callers with a field cap pass the remaining capacity, i.e. the cap
   * minus what is already picked.
   */
  maxSelectable?: number
  /** Assets (by asset rowId) that are already picked; their rows are disabled. */
  disabledAssetIds?: readonly string[]
  /** Called with the chosen assets when the user confirms the selection. */
  onConfirm: (items: AssetGalleryItemFragment[]) => void
}

export interface AssetGridSelection {
  mode: AssetSelectionMode
  isSelectable?: (item: AssetGalleryItemFragment) => boolean
  /** Whether the select-all header checkbox is shown. Hidden for capped pickers. */
  selectAll?: boolean
  rowSelection?: RowSelectionState
  onRowSelectionChange?: (selection: RowSelectionState) => void
}

export function galleryItemKind(
  item: AssetGalleryItemFragment,
): AssetKind | null {
  const asset = readFragment(AssetGalleryAssetFragment, item.asset)
  return asset?.category ?? null
}

export function galleryItemAssetId(
  item: AssetGalleryItemFragment,
): string | null {
  const asset = readFragment(AssetGalleryAssetFragment, item.asset)
  return asset?.rowId ?? null
}

export function makeIsSelectable(
  accept: AssetKind[] | undefined,
  disabledAssetIds?: readonly string[],
): ((item: AssetGalleryItemFragment) => boolean) | undefined {
  const allowed = accept?.length ? new Set<AssetKind>(accept) : null
  const disabled = disabledAssetIds?.length
    ? new Set<string>(disabledAssetIds)
    : null
  if (!allowed && !disabled) return undefined
  return (item) => {
    if (allowed) {
      const kind = galleryItemKind(item)
      if (kind == null || !allowed.has(kind)) return false
    }
    if (disabled) {
      const assetId = galleryItemAssetId(item)
      if (assetId != null && disabled.has(assetId)) return false
    }
    return true
  }
}
