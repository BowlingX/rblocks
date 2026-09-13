import type { AssetGalleryItemFragment as AssetGalleryItemData } from '#gql/graphql.js'

import type { GalleryUploadRow } from '../gallery-upload-row.js'

export type AssetGridRow = AssetGalleryItemData | GalleryUploadRow

export function isUploadRow(row: AssetGridRow): row is GalleryUploadRow {
  return 'kind' in row && row.kind === 'upload'
}

export function gridRowId(row: AssetGridRow) {
  return isUploadRow(row) ? row.id : row.rowId
}

export const itemLabel = (item: AssetGalleryItemData) => item.name || item.slug
