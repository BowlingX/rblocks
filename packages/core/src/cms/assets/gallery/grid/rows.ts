import type { AssetGalleryItemFragment as AssetGalleryItemData } from '#gql/graphql.js'

import type { GalleryUploadRow } from '../gallery-upload-row.js'

export type AssetGridRow = AssetGalleryItemData | GalleryUploadRow

export function isUploadRow(row: AssetGridRow): row is GalleryUploadRow {
  return 'kind' in row && row.kind === 'upload'
}

export function gridRowId(row: AssetGridRow): string {
  return isUploadRow(row) ? row.id : row.rowId
}
