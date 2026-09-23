'use client'

import type { ReactNode } from 'react'

import { ListToolbar } from '#ui/list-toolbar'

import { AssetSearchInput } from './asset-search-input.js'

interface AssetGalleryToolbarProps {
  search: string
  onSearchChange: (value: string) => void
  /** Trailing action slot, e.g. the upload button. */
  actions?: ReactNode
}

export function AssetGalleryToolbar({
  search,
  onSearchChange,
  actions,
}: AssetGalleryToolbarProps) {
  return (
    <ListToolbar
      search={
        <AssetSearchInput value={search} onValueChange={onSearchChange} />
      }
      actions={actions}
    />
  )
}
