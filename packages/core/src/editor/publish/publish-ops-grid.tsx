'use client'

import { useMemo } from 'react'

import { FileEdit } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { OpsPagination, PublishOp } from '#cms/publish'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { restoreActionsColumn } from '#editor/restore'
import {
  type CellContext,
  DataGrid,
  type RowSelectionState,
  createDataGridColumns,
  createUserColumn,
} from '#ui/data-grid'

import {
  detailLabel,
  isTreeDeleteOp,
  opLabel,
  sourceLabel,
  type TreeDeleteOp,
  variantSuffix,
} from './publish-op-format.js'
import { messages } from './publish-ops-grid.lang.js'
import styles from './publish-ops-grid.module.css'

const getRowId = (op: PublishOp) => op.rowId

function OperationCell({ row }: CellContext<PublishOp, unknown>) {
  const intl = useIntl()
  const label = opLabel(row.original, intl)
  return (
    <span title={label} className={styles['operation']}>
      <FileEdit size={14} aria-hidden />
      <span>{label}</span>
    </span>
  )
}

function TargetCell({ row }: CellContext<PublishOp, unknown>) {
  const intl = useIntl()
  const collections = useOptionalWorkspaceConfig()?.collections
  const variant = variantSuffix(row.original, intl)
  return (
    <span>
      {sourceLabel(row.original, intl, collections)}
      {variant ? ` ${variant}` : ''}
    </span>
  )
}

function DetailCell({ row }: CellContext<PublishOp, unknown>) {
  const intl = useIntl()
  return (
    <span className={styles['detail']}>
      {detailLabel(row.original, intl) ?? ''}
    </span>
  )
}

function TreeCell({ row }: CellContext<PublishOp, unknown>) {
  return <span>{row.original.tree}</span>
}

interface PublishOpsGridProps {
  ops: PublishOp[]
  pagination?: OpsPagination
  loading: boolean
  /** When provided together with `onSelectionChange`, rows are selectable via a checkbox column. */
  selection?: RowSelectionState
  onSelectionChange?: (selection: RowSelectionState) => void
  /** When provided, `delete` rows gain a "Restore" row action that un-deletes the node. */
  onRestoreDelete?: (op: TreeDeleteOp) => void
}

export function PublishOpsGrid({
  ops,
  pagination,
  loading,
  selection,
  onSelectionChange,
  onRestoreDelete,
}: PublishOpsGridProps) {
  const intl = useIntl()

  const restorable =
    onRestoreDelete != null && ops.some((op) => isTreeDeleteOp(op))

  const columns = useMemo(
    () =>
      createDataGridColumns<PublishOp>([
        {
          id: 'operation',
          accessorFn: (op) => op.operation,
          header: intl.formatMessage(messages.colOperation),
          size: 150,
          cell: OperationCell,
        },
        {
          id: 'target',
          header: intl.formatMessage(messages.colTarget),
          minSize: 150,
          enableSorting: false,
          cell: TargetCell,
        },
        {
          id: 'detail',
          header: intl.formatMessage(messages.colDetail),
          enableSorting: false,
          cell: DetailCell,
        },
        {
          id: 'tree',
          accessorFn: (op) => op.tree,
          header: intl.formatMessage(messages.colTree),
          size: 90,
          cell: TreeCell,
        },
        createUserColumn<PublishOp>({
          id: 'by',
          header: intl.formatMessage(messages.colBy),
          size: 150,
          user: (op) => op.createdByUser,
        }),
        ...(restorable
          ? [restoreActionsColumn(intl, isTreeDeleteOp, onRestoreDelete)]
          : []),
      ]),
    [intl, restorable, onRestoreDelete],
  )

  return (
    <DataGrid.Root<PublishOp>
      aria-label={intl.formatMessage(messages.gridLabel)}
      className={styles['grid']}
      columns={columns}
      data={ops}
      getRowId={getRowId}
      fluidColumnId="target"
      enableRowSelection={onSelectionChange != null}
      rowSelection={selection}
      onRowSelectionChange={onSelectionChange}
      isLoading={loading}
      onLoadMore={pagination?.loadMore}
      hasNextPage={pagination?.hasNextPage}
      isLoadingMore={pagination?.loadingMore}
      emptyState={intl.formatMessage(messages.empty)}
      estimateRowSize={36}
    />
  )
}
