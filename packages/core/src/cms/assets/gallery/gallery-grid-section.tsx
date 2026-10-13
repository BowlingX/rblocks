'use client'

import { useIntl } from 'react-intl'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'
import type { DataGridRefresh } from '#ui/data-grid'

import type { AssetGridSelection } from './gallery-selection.js'
import type { AssetGallerySortState } from './gallery-state.js'
import type { AssetGalleryUpload } from './gallery-upload-row.js'

import { messages } from './asset-gallery-toolbar.lang.js'
import { GalleryDropOverlay } from './gallery-drop-overlay.js'
import styles from './gallery-grid-section.module.css'
import { AssetGrid } from './grid/asset-grid.js'

export interface GalleryGridSectionProps {
  items: AssetGalleryItemFragment[]
  totalCount: number | null
  loading: boolean
  loadingMore: boolean
  hasNextPage: boolean
  onLoadMore: () => void
  sort: AssetGallerySortState
  onSortChange: (sort: AssetGallerySortState) => void
  onEditAsset?: (item: AssetGalleryItemFragment) => void
  onDeleteAsset?: (item: AssetGalleryItemFragment) => void
  onShowAssetUsage?: (item: AssetGalleryItemFragment) => void
  onActivateAsset?: (item: AssetGalleryItemFragment) => void
  selection?: AssetGridSelection
  readOnly?: boolean
  isSearching: boolean
  upload?: AssetGalleryUpload
  refresh?: DataGridRefresh
}

/**
 * The grid pane of the gallery browser: the asset table wrapped in the upload
 * dropzone with its overlay and hidden picker inputs. Upload rows and the
 * upload-deduped listing apply only while no search is active.
 */
export function GalleryGridSection({
  items,
  totalCount,
  loading,
  loadingMore,
  hasNextPage,
  onLoadMore,
  sort,
  onSortChange,
  onEditAsset,
  onDeleteAsset,
  onShowAssetUsage,
  onActivateAsset,
  selection,
  readOnly,
  isSearching,
  upload,
  refresh,
}: GalleryGridSectionProps) {
  const intl = useIntl()
  const activeUpload = upload && !isSearching ? upload : undefined
  const dropzoneProps =
    upload && !upload.disabled ? upload.rootProps : undefined
  return (
    <div className={styles['grid']} {...dropzoneProps}>
      <AssetGrid
        refresh={refresh}
        items={activeUpload ? activeUpload.items : items}
        totalCount={totalCount}
        searching={isSearching}
        loading={loading}
        loadingMore={loadingMore}
        hasNextPage={hasNextPage}
        onLoadMore={onLoadMore}
        sort={sort}
        onSortChange={onSortChange}
        onEdit={onEditAsset}
        onDelete={onDeleteAsset}
        onShowUsage={onShowAssetUsage}
        onActivate={onActivateAsset}
        selection={selection}
        readOnly={readOnly}
        uploadRows={activeUpload?.rows}
        onCancelUpload={upload?.onCancel}
        onRetryUpload={upload?.onRetry}
        aria-label={intl.formatMessage(messages.gridLabel)}
      />
      {upload ? <GalleryDropOverlay dragging={upload.dragging} /> : null}
      {upload?.inputs}
    </div>
  )
}
