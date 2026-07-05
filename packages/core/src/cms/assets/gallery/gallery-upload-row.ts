import type { HTMLAttributes, ReactNode } from 'react'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import type { UploadFileStatus } from '../upload/upload-status.js'

export interface GalleryUploadRow {
  kind: 'upload'
  id: string
  fileId: string
  name: string
  sizeBytes: number | undefined
  mimeType: string
  previewUrl: string | undefined
  progress: number | null
  status: UploadFileStatus
  errorMessage: string | undefined
  canRetry: boolean
  assetId: string | undefined
}

export function hasActiveUploads(rows: readonly GalleryUploadRow[]): boolean {
  return rows.some(
    (row) => row.status === 'queued' || row.status === 'uploading',
  )
}

export interface AssetGalleryUpload {
  rows: GalleryUploadRow[]
  items: AssetGalleryItemFragment[]
  dragging: boolean
  disabled: boolean
  rootProps: HTMLAttributes<HTMLDivElement>
  inputs: ReactNode
  browseButtonProps: { type: 'button'; onClick: () => void }
  onCancel: (row: GalleryUploadRow) => void
  onRetry: (row: GalleryUploadRow) => void
}
