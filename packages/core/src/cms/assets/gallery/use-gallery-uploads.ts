'use client'

import { useCallback, useEffect, useMemo } from 'react'

import type { IntlShape } from 'react-intl'

import { useApolloClient } from '@apollo/client/react'
import { useUppyState } from '@uppy/react'
import { compact } from 'es-toolkit'
import { useIntl } from 'react-intl'

import type {
  AssetGalleryAssetFragment as AssetGalleryAssetFragmentType,
  AssetGalleryItemFragment,
} from '#gql/graphql.js'

import { useFragment } from '#gql/fragment-masking.js'

import type {
  AssetProcessingEntry,
  AssetUppy,
  AssetUppyFile,
} from '../upload/index.js'
import type { GalleryUploadRow } from './gallery-upload-row.js'

import {
  canRetryUpload,
  deriveUploadError,
  deriveUploadStatus,
  uploadFileProps,
  uploadRetryAction,
} from '../upload/index.js'
import { RetryAssetProcessingMutation } from '../upload/operations.js'
import { AssetGalleryAssetFragment } from './operations.js'

type ListedAsset = Pick<
  AssetGalleryAssetFragmentType,
  'rowId' | 'state' | 'classificationStatus'
>

function pipelineSettled(asset: ListedAsset): boolean {
  return asset.state === 'ready' && asset.classificationStatus !== 'pending'
}

function isSwappedOut(
  file: AssetUppyFile,
  listedAssets: ReadonlyMap<string, ListedAsset>,
): boolean {
  const assetId = file.progress?.uploadComplete ? file.meta.assetId : undefined
  const listed = assetId ? listedAssets.get(assetId) : undefined
  return listed != null && pipelineSettled(listed)
}

function withoutUploadedAssets(
  items: readonly AssetGalleryItemFragment[],
  assets: readonly ListedAsset[],
  uploadAssetIds: ReadonlySet<string>,
) {
  const visible: AssetGalleryItemFragment[] = []
  let assetIndex = 0
  for (const item of items) {
    if (item.asset == null) {
      visible.push(item)
      continue
    }
    const asset = assets[assetIndex]
    assetIndex += 1
    if (!asset || !uploadAssetIds.has(asset.rowId)) visible.push(item)
  }
  return visible
}

function listedProcessingEntry(
  listed: ListedAsset | undefined,
): AssetProcessingEntry | undefined {
  if (!listed) return undefined
  return {
    state: listed.state,
    errorReason: null,
    classificationStatus: listed.classificationStatus,
  }
}

function toUploadRow(
  intl: IntlShape,
  file: AssetUppyFile,
  processing: AssetProcessingEntry | undefined,
): GalleryUploadRow {
  const status = deriveUploadStatus(file, processing)
  const props = uploadFileProps(file)
  return {
    kind: 'upload',
    id: `upload:${file.id}`,
    fileId: file.id,
    name: props.name,
    sizeBytes: props.sizeBytes,
    mimeType: props.mimeType,
    previewUrl: props.previewUrl,
    progress: status === 'uploading' ? (props.progress ?? null) : null,
    status,
    errorMessage:
      status === 'failed'
        ? deriveUploadError(intl, file, processing)
        : undefined,
    canRetry: status === 'failed' && canRetryUpload(file, processing),
    assetId: file.meta.assetId,
  }
}

export interface UseGalleryUploadsOptions {
  uppy: AssetUppy
  processingStates: ReadonlyMap<string, AssetProcessingEntry>
  resetProcessing: (assetId: string) => void
  items: readonly AssetGalleryItemFragment[]
}

export interface GalleryUploadsResult {
  rows: GalleryUploadRow[]
  /** The listing without rows that a visible upload row already represents. */
  visibleItems: AssetGalleryItemFragment[]
  cancelUpload: (row: GalleryUploadRow) => void
  retryUpload: (row: GalleryUploadRow) => void
}

function fileProcessing(
  file: AssetUppyFile,
  processingStates: ReadonlyMap<string, AssetProcessingEntry>,
  listedAssets: ReadonlyMap<string, ListedAsset>,
) {
  const assetId = file.meta.assetId
  if (!assetId) return
  return (
    processingStates.get(assetId) ??
    (file.progress?.uploadComplete
      ? listedProcessingEntry(listedAssets.get(assetId))
      : undefined)
  )
}

function useUploadRetry({
  uppy,
  processingStates,
  resetProcessing,
}: UseGalleryUploadsOptions) {
  const client = useApolloClient()
  return useCallback(
    (row: GalleryUploadRow) => {
      const file = uppy.getFile(row.fileId)
      if (!file) return
      const processing = row.assetId
        ? processingStates.get(row.assetId)
        : undefined
      uploadRetryAction(file, processing, {
        retryProcessing(assetId) {
          resetProcessing(assetId)
          client
            .mutate({
              mutation: RetryAssetProcessingMutation,
              variables: { assetId },
            })
            .catch(() => {})
        },
        retryUpload(fileId) {
          uppy.setFileMeta(fileId, { serverErrorCode: undefined })
          void uppy.retryUpload(fileId)
        },
      })
    },
    [client, processingStates, resetProcessing, uppy],
  )
}

export function useGalleryUploads(
  options: UseGalleryUploadsOptions,
): GalleryUploadsResult {
  const { uppy, processingStates, items } = options
  const intl = useIntl()
  const files = useUppyState(uppy, (state) => state.files)

  const assetRefs = useMemo(
    () => items.map((item) => item.asset).filter((asset) => asset != null),
    [items],
  )
  const assets = useFragment(AssetGalleryAssetFragment, assetRefs)
  const listedAssets = useMemo(
    () => new Map(assets.map((asset) => [asset.rowId, asset])),
    [assets],
  )

  useEffect(() => {
    for (const file of Object.values(files)) {
      if (isSwappedOut(file, listedAssets)) {
        uppy.removeFile(file.id)
      }
    }
  }, [files, listedAssets, uppy])

  const rows = useMemo<GalleryUploadRow[]>(
    () =>
      Object.values(files)
        .filter((file) => !isSwappedOut(file, listedAssets))
        .map((file) =>
          toUploadRow(
            intl,
            file,
            fileProcessing(file, processingStates, listedAssets),
          ),
        ),
    [files, intl, listedAssets, processingStates],
  )

  const visibleItems = useMemo(
    () =>
      withoutUploadedAssets(
        items,
        assets,
        new Set(compact(rows.map((row) => row.assetId))),
      ),
    [items, assets, rows],
  )

  const cancelUpload = useCallback(
    (row: GalleryUploadRow) => {
      uppy.removeFile(row.fileId)
    },
    [uppy],
  )

  const retryUpload = useUploadRetry(options)

  return { rows, visibleItems, cancelUpload, retryUpload }
}
