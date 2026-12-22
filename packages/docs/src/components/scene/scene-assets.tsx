'use client'

import { useEffect, useMemo } from 'react'

import type {
  AssetGalleryUpload,
  GalleryUploadRow,
} from '@rblocks/core/internal/cms/assets/gallery/gallery-upload-row.js'

import {
  AssetGalleryBrowser,
  type AssetGalleryViewState,
} from '@rblocks/core/cms/assets/gallery'
import { AssetEditDialog } from '@rblocks/core/internal/cms/assets/gallery/edit/asset-edit-dialog.jsx'
import { DEFAULT_GALLERY_SORT } from '@rblocks/core/internal/cms/assets/gallery/gallery-state.js'
import { useAssetGalleryItems } from '@rblocks/core/internal/cms/assets/gallery/use-asset-gallery-items.js'
import { Button } from '@rblocks/core/ui/button'
import { Toast } from '@rblocks/core/ui/toast'
import { Upload } from 'lucide-react'

import { demoImageDataUrl } from '../cms-mock/demo-assets'
import { EVENT_FOLDER_ID, EVENT_IMAGES } from '../cms-mock/event-assets'
import { SceneApp } from './scene-app'
import { markSceneReady, useFramePosition } from './scene-frame'

const UPLOAD_FROM = 0.15
const UPLOAD_TO = 0.6
const OPENED = 0.75

const UPLOADED = EVENT_IMAGES.slice(-2)
const OPENED_IMAGE = EVENT_IMAGES[0]!

const folder: AssetGalleryViewState = {
  folderId: EVENT_FOLDER_ID,
  search: '',
  sort: DEFAULT_GALLERY_SORT,
  category: null,
}

function noop() {}

const isUploaded = (position: number) => position >= UPLOAD_TO
const isEditing = (position: number) => position >= OPENED

function uploadProgress(position: number) {
  if (position < UPLOAD_FROM || position >= UPLOAD_TO) return null
  return Math.round(
    ((position - UPLOAD_FROM) / (UPLOAD_TO - UPLOAD_FROM)) * 100,
  )
}

const waitingRows = UPLOADED.map((image): GalleryUploadRow => ({
  kind: 'upload',
  id: `upload:${image.id}`,
  fileId: image.id,
  name: image.filename,
  sizeBytes: Number(image.sizeBytes),
  mimeType: 'image/jpeg',
  previewUrl: demoImageDataUrl(image),
  progress: 0,
  status: 'uploading',
  errorMessage: undefined,
  canRetry: false,
  assetId: undefined,
}))

function galleryUpload(
  progress: number | null,
  items: AssetGalleryUpload['items'],
): AssetGalleryUpload {
  const rows = waitingRows.map((row, index) =>
    Object.assign({}, row, {
      progress: Math.min(
        100,
        Math.round((progress ?? 0) * (1.3 - index * 0.3)),
      ),
    }),
  )
  return {
    rows: progress === null ? [] : rows,
    items,
    dragging: false,
    disabled: false,
    rootProps: {},
    inputs: null,
    browseButtonProps: { type: 'button', onClick: noop },
    onCancel: noop,
    onRetry: noop,
  }
}

const uploadButton = (
  <Button variant="secondary" size="sm" startIcon={<Upload />}>
    Upload
  </Button>
)

function AssetsScene() {
  const uploaded = useFramePosition(isUploaded)
  const progress = useFramePosition(uploadProgress)
  const editing = useFramePosition(isEditing)
  const { items, totalCount, loading } = useAssetGalleryItems(folder)
  const listed = useMemo(
    () =>
      uploaded
        ? items
        : items.filter(
            (item) => !UPLOADED.some((image) => image.name === item.name),
          ),
    [items, uploaded],
  )
  const upload = useMemo(
    () => galleryUpload(progress, listed),
    [progress, listed],
  )
  const opened = items.find((item) => item.name === OPENED_IMAGE.name) ?? null
  useEffect(markSceneReady, [])
  return (
    <div className="flex h-dvh p-4 max-[58rem]:[&>:first-child>:first-child]:hidden!">
      <AssetGalleryBrowser
        state={folder}
        isSearching={false}
        onSelectFolder={noop}
        onSearchChange={noop}
        onSortChange={noop}
        items={listed}
        totalCount={totalCount === null ? null : listed.length}
        loading={loading}
        loadingMore={false}
        hasNextPage={false}
        onLoadMore={noop}
        onDropAsset={noop}
        onEditAsset={noop}
        toolbarActions={uploadButton}
        upload={upload}
      />
      <AssetEditDialog item={opened} open={editing} onOpenChange={noop} />
    </div>
  )
}

/** The library folder of the event; files are uploaded and one is opened up to the position the homepage asks for. */
export function SceneAssets() {
  return (
    <SceneApp assets>
      <Toast.Provider>
        <AssetsScene />
      </Toast.Provider>
    </SceneApp>
  )
}
