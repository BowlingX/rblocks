'use client'

import { ArchiveRestore, Plus, Trash2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { Button } from '#ui/button'
import { ListToolbar } from '#ui/list-toolbar'
import { SearchInput } from '#ui/search-input'

import { CollectionCsvMenu } from './collection-csv-menu.js'
import { messages } from './collections-view.lang.js'

export interface CollectionToolbarProps {
  collection: CollectionSchema
  search: string
  onSearchChange: (search: string) => void
  readOnly: boolean
  /** Shows a bulk delete for the selected rows. */
  selectedCount: number
  onDeleteSelected: () => void
  onNewItem: () => void
  /** Opens the collection's deleted items. */
  onShowTrash: () => void
}

/** Search, bulk delete, CSV and add actions above a collection's grid. */
export function CollectionToolbar({
  collection,
  search,
  onSearchChange,
  readOnly,
  selectedCount,
  onDeleteSelected,
  onNewItem,
  onShowTrash,
}: CollectionToolbarProps) {
  const intl = useIntl()
  return (
    <ListToolbar
      search={
        <SearchInput
          value={search}
          onValueChange={onSearchChange}
          placeholder={intl.formatMessage(messages.searchPlaceholder)}
          aria-label={intl.formatMessage(messages.searchLabel)}
        />
      }
      actions={
        <>
          {!readOnly && selectedCount > 0 ? (
            <Button
              size="sm"
              variant="ghost"
              startIcon={<Trash2 />}
              onClick={onDeleteSelected}
            >
              {intl.formatMessage(messages.deleteSelected)}
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="ghost"
            startIcon={<ArchiveRestore />}
            onClick={onShowTrash}
          >
            {intl.formatMessage(messages.trash)}
          </Button>
          <CollectionCsvMenu collection={collection} readOnly={readOnly} />
          {readOnly ? null : (
            <Button
              size="sm"
              variant="primary"
              startIcon={<Plus />}
              onClick={onNewItem}
            >
              {intl.formatMessage(messages.addItem)}
            </Button>
          )}
        </>
      }
    />
  )
}
