import type { RowSelectionState } from '@tanstack/react-table'

import type { AssetKind } from '#cms/assets'
import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { useFragment as readFragment } from '#gql/fragment-masking.js'

import { AssetGalleryAssetFragment } from './operations.js'

export type AssetSelectionMode = 'single' | 'multi'

export interface AssetGalleryPickerConfig {
  mode: AssetSelectionMode
  /** Media kinds this picker accepts; the query filters to them server-side. */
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

export function galleryItemAssetId(
  item: AssetGalleryItemFragment,
): string | null {
  const asset = readFragment(AssetGalleryAssetFragment, item.asset)
  return asset?.rowId ?? null
}

/** Disables rows already picked in this session. */
export function makeIsSelectable(
  disabledAssetIds?: readonly string[],
): ((item: AssetGalleryItemFragment) => boolean) | undefined {
  const disabled = disabledAssetIds?.length
    ? new Set<string>(disabledAssetIds)
    : null
  if (!disabled) return undefined
  return (item) => {
    const assetId = galleryItemAssetId(item)
    return assetId == null || !disabled.has(assetId)
  }
}
