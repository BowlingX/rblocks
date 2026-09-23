import { createContext } from 'react'

import type { AssetGalleryItemFragment as AssetGalleryItemData } from '#gql/graphql.js'

import type { GalleryUploadRow } from '../gallery-upload-row.js'

export interface AssetGridActions {
  onEdit?: (item: AssetGalleryItemData) => void
  onDelete?: (item: AssetGalleryItemData) => void
  onShowUsage?: (item: AssetGalleryItemData) => void
  onCancelUpload?: (row: GalleryUploadRow) => void
  onRetryUpload?: (row: GalleryUploadRow) => void
}

export const AssetGridActionsContext = createContext<AssetGridActions>({})
