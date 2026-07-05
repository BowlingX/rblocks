import type { SortingState } from '#ui/data-grid'

import {
  type AssetGallerySortField,
  type AssetGallerySortState,
  DEFAULT_GALLERY_SORT,
} from '../gallery-state.js'

const SORT_FIELDS: readonly AssetGallerySortField[] = [
  'name',
  'fileType',
  'size',
  'createdAt',
]

function isAssetGallerySortField(id: string): id is AssetGallerySortField {
  return (SORT_FIELDS as readonly string[]).includes(id)
}

export function sortingStateFromGallery(
  sort: AssetGallerySortState,
): SortingState {
  if (sort.field === 'natural') return []
  return [{ id: sort.field, desc: sort.direction === 'desc' }]
}

export function galleryFromSortingState(
  sorting: SortingState,
): AssetGallerySortState {
  const [first] = sorting
  if (!first || !isAssetGallerySortField(first.id)) return DEFAULT_GALLERY_SORT
  return { field: first.id, direction: first.desc ? 'desc' : 'asc' }
}
