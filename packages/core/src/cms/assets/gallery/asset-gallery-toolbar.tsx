'use client'

import type { ReactNode } from 'react'

import { useIntl } from 'react-intl'

import { Text } from '#ui/text'

import { messages } from './asset-gallery-toolbar.lang.js'
import { AssetSearchInput } from './asset-search-input.js'
import styles from './styles.module.css'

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
    <div className={styles['toolbar']}>
      <div className={styles['toolbarSearch']}>
        <AssetSearchInput value={search} onValueChange={onSearchChange} />
      </div>
      {totalCount === null ? null : (
        <Text variant="secondary" size="sm">
          {intl.formatMessage(
            isSearching ? messages.searchResultCount : messages.assetCount,
            { count: totalCount },
          )}
        </Text>
      )}
      {actions ? (
        <div className={styles['toolbarActions']}>{actions}</div>
      ) : null}
    </div>
  )
}
