'use client'

import { type HTMLAttributes, useCallback } from 'react'

import { useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { type CellContext, ExpandToggle } from '#ui/data-grid'
import { Text } from '#ui/text'

import type { CollectionField } from './collection-fields.js'
import type { CollectionRow } from './collection-row.js'

import { messages } from './collection-grid.lang.js'
import styles from './collections-view.module.css'
import { itemTitle } from './item-title.js'

function TitleCell<TRow extends CollectionRow>({
  getValue,
}: CellContext<TRow, unknown>) {
  const intl = useIntl()
  const title = getValue<string>()
  if (title) return <span title={title}>{title}</span>
  return (
    <Text render={<span />} variant="secondary" size="sm" truncate>
      {intl.formatMessage(messages.untitled)}
    </Text>
  )
}

function TreeTitleCell<TRow extends CollectionRow>(
  context: CellContext<TRow, unknown>,
) {
  return (
    <span className={styles['treeTitle']}>
      <ExpandToggle row={context.row} />
      <TitleCell {...context} />
    </span>
  )
}

/** The column of an item's title field, `Untitled` in secondary text without one; in a tree indented with an expand toggle. */
export function titleColumn<TRow extends CollectionRow>(
  collection: CollectionSchema,
  fields: readonly CollectionField[],
  tree = false,
) {
  const title = fields.find((field) => field.key === collection.titleField)
  return {
    id: collection.titleField,
    header: title?.label ?? collection.titleField,
    accessorFn: (row: TRow) => itemTitle(collection, row),
    enableSorting: !tree && (title?.sortable ?? false),
    sortDescFirst: false,
    minSize: 200,
    cell: tree ? TreeTitleCell<TRow> : TitleCell<TRow>,
  }
}

/** Row props that mark the open item and open a row on click. */
export function useActiveRowProps<TRow extends CollectionRow>(
  activeId: string | null,
  onOpen: (row: TRow) => void,
) {
  return useCallback(
    (row: TRow): HTMLAttributes<HTMLTableRowElement> => ({
      'aria-current': row.rowId === activeId || undefined,
      onClick: () => onOpen(row),
    }),
    [activeId, onOpen],
  )
}
