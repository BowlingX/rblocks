'use client'

import { type ComponentProps, type ReactNode, useMemo } from 'react'

import { UppyContextProvider, useUppyEvent } from '@uppy/react'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { useToast } from '#ui/toast'

import type { AssetUploadConfigValue, AssetUppy } from '../upload/index.js'
import type { AssetGalleryUpload } from './gallery-upload-row.js'

import {
  concernsUploads,
  useAssetProcessing,
  useAssetUppy,
} from '../upload/index.js'
import { useGalleryDropzone } from './use-gallery-dropzone.js'
import { useGalleryUploads } from './use-gallery-uploads.js'

interface AssetGalleryUploadScopeProps {
  config: AssetUploadConfigValue
  getParentId: () => string | null
  getSeedOrderIndex: () => string | null
  items: readonly AssetGalleryItemFragment[]
  subscribeToProcessing: boolean
  disabled: boolean
  onFilesAdded: () => void
  children: (upload: AssetGalleryUpload) => ReactNode
}

export function AssetGalleryUploadScope({
  config,
  getParentId,
  getSeedOrderIndex,
  ...bindingProps
}: AssetGalleryUploadScopeProps) {
  const uppy = useAssetUppy(config, { getParentId, getSeedOrderIndex })
  return (
    <UppyContextProvider
      uppy={
        uppy as unknown as ComponentProps<typeof UppyContextProvider>['uppy']
      }
    >
      <GalleryUploadBindings uppy={uppy} {...bindingProps} />
    </UppyContextProvider>
  )
}

interface GalleryUploadBindingsProps extends Omit<
  AssetGalleryUploadScopeProps,
  'config' | 'getParentId' | 'getSeedOrderIndex'
> {
  uppy: AssetUppy
}

function GalleryUploadBindings({
  uppy,
  items,
  subscribeToProcessing,
  disabled,
  onFilesAdded,
  children,
}: GalleryUploadBindingsProps) {
  const toast = useToast()
  const { states, reset } = useAssetProcessing({
    skip: !subscribeToProcessing,
    tracks: (assetId) => concernsUploads(uppy.getFiles(), assetId),
  })
  const uploads = useGalleryUploads({
    uppy,
    processingStates: states,
    resetProcessing: reset,
    items,
  })
  const dropzone = useGalleryDropzone({ disabled })

  useUppyEvent(uppy, 'files-added', onFilesAdded)
  useUppyEvent(uppy, 'restriction-failed', (_file, restrictionError) => {
    toast.add({ title: restrictionError.message, type: 'error' })
  })

  const upload = useMemo<AssetGalleryUpload>(
    () => ({
      rows: uploads.rows,
      items: uploads.visibleItems,
      dragging: dropzone.dragging,
      disabled,
      rootProps: dropzone.rootProps,
      inputs: dropzone.inputs,
      browseButtonProps: dropzone.browseButtonProps,
      onCancel: uploads.cancelUpload,
      onRetry: uploads.retryUpload,
    }),
    [
      uploads.rows,
      uploads.visibleItems,
      uploads.cancelUpload,
      uploads.retryUpload,
      dropzone.dragging,
      dropzone.rootProps,
      dropzone.inputs,
      dropzone.browseButtonProps,
      disabled,
    ],
  )

  return <>{children(upload)}</>
}
