'use client'

import { use } from 'react'

import { GripVertical } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'
import { VisuallyHidden } from '#ui/visually-hidden'

import type { ColumnDef, RowData } from './table-features.js'

import { messages } from './data-grid.lang.js'
import { SortableRowContext } from './sortable-row-context.js'
import styles from './styles.module.css'

export const REORDER_COLUMN_ID = '__reorder'

const REORDER_COLUMN_WIDTH = 36

function ReorderColumnLabel() {
  const intl = useIntl()
  return (
    <VisuallyHidden>
      {intl.formatMessage(messages.reorderColumn)}
    </VisuallyHidden>
  )
}

function DragHandleCell() {
  const intl = useIntl()
  const handle = use(SortableRowContext)
  if (!handle) return null
  return (
    <IconButton
      {...handle}
      type="button"
      variant="ghost"
      size="sm"
      className={styles['dragHandle']}
      aria-label={intl.formatMessage(messages.dragRow)}
    >
      <GripVertical />
    </IconButton>
  )
}

export function createReorderColumn<TData extends RowData>(): ColumnDef<
  TData,
  unknown
> {
  return {
    id: REORDER_COLUMN_ID,
    size: REORDER_COLUMN_WIDTH,
    minSize: REORDER_COLUMN_WIDTH,
    maxSize: REORDER_COLUMN_WIDTH,
    enableResizing: false,
    enableSorting: false,
    header: ReorderColumnLabel,
    cell: DragHandleCell,
  }
}
