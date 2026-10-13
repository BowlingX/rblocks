'use client'

import { type ReactNode, useMemo } from 'react'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'
import type { DataGridRefresh } from '#ui/data-grid'

import { ListToolbar } from '#ui/list-toolbar'

import type { AssetGridSelection } from './gallery-selection.js'
import type {
  AssetGallerySortState,
  AssetGalleryViewState,
} from './gallery-state.js'
import type { AssetGalleryUpload } from './gallery-upload-row.js'

import styles from './asset-gallery-browser.module.css'
import { AssetSearchInput } from './asset-search-input.js'
import { GalleryGridSection } from './gallery-grid-section.js'
import { hasActiveUploads } from './gallery-upload-row.js'
import { AssetGalleryTree } from './tree/asset-gallery-tree.js'

export interface AssetGalleryBrowserProps {
  /** Current folder/search/sort view state. */
  state: AssetGalleryViewState
  /** Whether the grid currently shows global search results. */
  isSearching: boolean
  onSelectFolder: (id: string | null) => void
  onSearchChange: (term: string) => void
  onSortChange: (sort: AssetGallerySortState) => void
  /** Loaded asset rows of the active listing. */
  items: AssetGalleryItemFragment[]
  totalCount: number | null
  loading: boolean
  loadingMore: boolean
  hasNextPage: boolean
  onLoadMore: () => void
  /** Called when an asset row is dropped onto a folder (`parentName` = target folder name, null for the root). */
  onDropAsset: (
    nodeRowId: string,
    parentId: string | null,
    parentName: string | null,
  ) => void
  /** Shows an edit action per row. */
  onEditAsset?: (item: AssetGalleryItemFragment) => void
  /** Shows a delete action per row. */
  onDeleteAsset?: (item: AssetGalleryItemFragment) => void
  /** Shows a "Show usage" action per row. */
  onShowAssetUsage?: (item: AssetGalleryItemFragment) => void
  /** Called when a row is clicked, e.g. to open the asset or pick it. */
  onActivateAsset?: (item: AssetGalleryItemFragment) => void
  /** Picker selection wiring; enables checkbox selection (multi) and disables non-matching rows. */
  selection?: AssetGridSelection
  /** Hides all management affordances (folder actions, row actions, dragging). */
  readOnly?: boolean
  /** Trailing toolbar slot, e.g. the upload button. */
  toolbarActions?: ReactNode
  /** Integrated upload wiring: grid dropzone, in-grid upload rows and the picker input. */
  upload?: AssetGalleryUpload
  refresh?: DataGridRefresh
}

/**
 * Split-view asset browser: a folders-only tree beside a searchable, sortable,
 * endlessly scrolling asset table. Pure composition without dialogs or
 * mutations, so it can back both the management gallery and a future picker.
 */
export function AssetGalleryBrowser({
  state,
  isSearching,
  onSelectFolder,
  onSearchChange,
  onSortChange,
  items,
  totalCount,
  loading,
  loadingMore,
  hasNextPage,
  onLoadMore,
  onDropAsset,
  onEditAsset,
  onDeleteAsset,
  onShowAssetUsage,
  onActivateAsset,
  selection,
  readOnly,
  toolbarActions,
  upload,
  refresh,
}: AssetGalleryBrowserProps) {
  const uploading = useMemo(
    () => Boolean(upload && hasActiveUploads(upload.rows)),
    [upload],
  )
  return (
    <div className={styles['browser']}>
      <AssetGalleryTree
        selectedFolderId={state.folderId}
        onSelectFolder={onSelectFolder}
        onDropAsset={onDropAsset}
        readOnly={readOnly}
        dimmed={uploading}
      />
      <div className={styles['main']}>
        <ListToolbar
          search={
            <AssetSearchInput
              value={state.search}
              onValueChange={onSearchChange}
            />
          }
          actions={toolbarActions}
        />
        <GalleryGridSection
          refresh={refresh}
          items={items}
          totalCount={totalCount}
          loading={loading}
          loadingMore={loadingMore}
          hasNextPage={hasNextPage}
          onLoadMore={onLoadMore}
          sort={state.sort}
          onSortChange={onSortChange}
          onEditAsset={onEditAsset}
          onDeleteAsset={onDeleteAsset}
          onShowAssetUsage={onShowAssetUsage}
          onActivateAsset={onActivateAsset}
          selection={selection}
          readOnly={readOnly}
          isSearching={isSearching}
          upload={upload}
        />
      </div>
    </div>
  )
}
