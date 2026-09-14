'use client'

import type { ReactNode } from 'react'

import { useIntl } from 'react-intl'

import { ListToolbar } from '#ui/list-toolbar'

import { messages } from './asset-gallery-toolbar.lang.js'
import { AssetSearchInput } from './asset-search-input.js'

interface AssetGalleryToolbarProps {
  search: string
  onSearchChange: (value: string) => void
  /** Total row count of the active listing; hidden while unknown. */
  totalCount: number | null
  /** Whether the grid currently shows global search results. */
  isSearching: boolean
  /** Trailing action slot, e.g. the upload button. */
  actions?: ReactNode
}

export function AssetGalleryToolbar({
  search,
  onSearchChange,
  totalCount,
  isSearching,
  actions,
}: AssetGalleryToolbarProps) {
  const intl = useIntl()
  return (
    <ListToolbar
      search={
        <AssetSearchInput value={search} onValueChange={onSearchChange} />
      }
      summary={
        totalCount === null
          ? null
          : intl.formatMessage(
              isSearching ? messages.searchResultCount : messages.assetCount,
              { count: totalCount },
            )
      }
      actions={actions}
    />
  )
}
