import type { AssetKind } from '#cms/assets'

import type {
  AssetFolderNodesQueryVariables,
  AssetGallerySort,
  AssetSearchNodesQueryVariables,
} from '../../../gql/graphql.js'
import type {
  AssetFolderNodesQuery,
  AssetSearchNodesQuery,
} from './operations.js'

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
  /** Media kinds a type-restricted picker accepts; null lists every kind. */
  category: AssetKind[] | null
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

function sharedVariables(
  state: AssetGalleryViewState,
  pageSize: number,
): Omit<AssetFolderNodesQueryVariables, 'folderId'> {
  return {
    sort: SORT_FIELD_TO_ENUM[state.sort.field],
    desc: state.sort.direction === 'desc',
    category: state.category?.length ? state.category : null,
    first: pageSize,
  }
}

export function buildFolderVariables(
  state: AssetGalleryViewState,
  pageSize: number = ASSET_GALLERY_PAGE_SIZE,
): AssetFolderNodesQueryVariables {
  return { ...sharedVariables(state, pageSize), folderId: state.folderId }
}

/** Searching spans the whole tree, so the selected folder is deliberately dropped. */
export function buildSearchVariables(
  state: AssetGalleryViewState,
  pageSize: number = ASSET_GALLERY_PAGE_SIZE,
): AssetSearchNodesQueryVariables {
  return { ...sharedVariables(state, pageSize), search: state.search.trim() }
}

/**
 * The query currently backing the grid, as a refetch descriptor — browsing and
 * searching are different server fields, so a mutation cannot assume which one
 * to invalidate. Built by `useAssetGalleryItems`, which owns the choice.
 */
export type ActiveGalleryQuery =
  | {
      query: typeof AssetFolderNodesQuery
      variables: AssetFolderNodesQueryVariables
    }
  | {
      query: typeof AssetSearchNodesQuery
      variables: AssetSearchNodesQueryVariables
    }
