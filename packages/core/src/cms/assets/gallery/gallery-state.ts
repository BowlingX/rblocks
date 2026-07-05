import type {
  AssetGallerySort,
  AssetGalleryNodesQueryVariables,
} from '../../../gql/graphql.js'

export const GALLERY_ROOT_ID = 'asset-gallery-root'

export const ASSET_GALLERY_PAGE_SIZE = 60

export type AssetGallerySortField =
  | 'natural'
  | 'name'
  | 'fileType'
  | 'size'
  | 'createdAt'

export type AssetGallerySortDirection = 'asc' | 'desc'

export interface AssetGallerySortState {
  field: AssetGallerySortField
  direction: AssetGallerySortDirection
}

export interface AssetGalleryViewState {
  folderId: string | null
  search: string
  sort: AssetGallerySortState
}

export const DEFAULT_GALLERY_SORT: AssetGallerySortState = {
  field: 'natural',
  direction: 'asc',
}

const SORT_FIELD_TO_ENUM: Record<AssetGallerySortField, AssetGallerySort> = {
  natural: 'natural',
  name: 'name',
  fileType: 'content_type',
  size: 'size',
  createdAt: 'created_at',
}

export function isSearchActive(state: AssetGalleryViewState): boolean {
  return state.search.trim().length > 0
}

export function buildGalleryVariables(
  state: AssetGalleryViewState,
  pageSize: number = ASSET_GALLERY_PAGE_SIZE,
): AssetGalleryNodesQueryVariables {
  const searching = isSearchActive(state)
  return {
    folderId: searching ? null : state.folderId,
    search: searching ? state.search.trim() : null,
    sort: SORT_FIELD_TO_ENUM[state.sort.field],
    desc: state.sort.direction === 'desc',
    first: pageSize,
  }
}
