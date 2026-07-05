'use client'

import { useCallback, useState } from 'react'

import {
  type AssetGallerySortState,
  type AssetGalleryViewState,
  DEFAULT_GALLERY_SORT,
  isSearchActive,
} from './gallery-state.js'

const INITIAL_STATE: AssetGalleryViewState = {
  folderId: null,
  search: '',
  sort: DEFAULT_GALLERY_SORT,
}

export function useAssetGalleryState() {
  const [state, setState] = useState<AssetGalleryViewState>(INITIAL_STATE)

  const selectFolder = useCallback((id: string | null) => {
    setState((previous) => ({ ...previous, folderId: id, search: '' }))
  }, [])

  const setSearch = useCallback((term: string) => {
    setState((previous) => ({ ...previous, search: term }))
  }, [])

  const setSort = useCallback((sort: AssetGallerySortState) => {
    setState((previous) => ({ ...previous, sort }))
  }, [])

  return {
    state,
    isSearching: isSearchActive(state),
    selectFolder,
    setSearch,
    setSort,
  }
}
