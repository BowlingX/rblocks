'use client'

import { useCallback, useMemo, useState } from 'react'

import type { AssetKind } from '#cms/assets'

import {
  type AssetGallerySortState,
  type AssetGalleryViewState,
  DEFAULT_GALLERY_SORT,
  isSearchActive,
} from './gallery-state.js'

type BrowseState = Omit<AssetGalleryViewState, 'category'>

const INITIAL_STATE: BrowseState = {
  folderId: null,
  search: '',
  sort: DEFAULT_GALLERY_SORT,
}

export function useAssetGalleryState(category: AssetKind[] | null = null) {
  const [browse, setBrowse] = useState<BrowseState>(INITIAL_STATE)

  const selectFolder = useCallback((id: string | null) => {
    setBrowse((previous) => ({ ...previous, folderId: id, search: '' }))
  }, [])

  const setSearch = useCallback((term: string) => {
    setBrowse((previous) => ({ ...previous, search: term }))
  }, [])

  const setSort = useCallback((sort: AssetGallerySortState) => {
    setBrowse((previous) => ({ ...previous, sort }))
  }, [])

  // Merged rather than seeded into state: the accepted kinds come from the
  // picker's props and must follow them, not the first render.
  const state = useMemo<AssetGalleryViewState>(
    () => ({ ...browse, category }),
    [browse, category],
  )

  return {
    state,
    isSearching: isSearchActive(state),
    selectFolder,
    setSearch,
    setSort,
  }
}
