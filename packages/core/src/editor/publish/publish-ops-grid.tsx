'use client'

import { useMemo } from 'react'

import { FileEdit } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { PublishOp } from '#cms/publish'

import {
  type CellContext,
  DataGrid,
  type RowSelectionState,
  createDataGridColumns,
} from '#ui/data-grid'

import {
  detailLabel,
  opLabel,
  sourceLabel,
  variantSuffix,
} from './publish-op-format.js'
import { messages } from './publish-ops-grid.lang.js'
import styles from './publish-ops-grid.module.css'

const getRowId = (op: PublishOp) => op.rowId

function OperationCell({ row }: CellContext<PublishOp, unknown>) {
  const intl = useIntl()
  return (
    <span className={styles['operation']}>
      <FileEdit size={14} aria-hidden />
      {opLabel(row.original, intl)}
    </span>
  )
}

function TargetCell({ row }: CellContext<PublishOp, unknown>) {
  const intl = useIntl()
  const variant = variantSuffix(row.original)
  return (
    <span>
      {sourceLabel(row.original, intl)}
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
  loading: boolean
  selection: RowSelectionState
  onSelectionChange: (selection: RowSelectionState) => void
}

export function PublishOpsGrid({
  ops,
  loading,
  selection,
  onSelectionChange,
}: PublishOpsGridProps) {
  const intl = useIntl()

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
      ]),
    [intl],
  )

  return (
    <DataGrid<PublishOp>
      aria-label={intl.formatMessage(messages.gridLabel)}
      className={styles['grid']}
      columns={columns}
      data={ops}
      getRowId={getRowId}
      enableRowSelection
      rowSelection={selection}
      onRowSelectionChange={onSelectionChange}
      isLoading={loading}
      emptyState={intl.formatMessage(messages.empty)}
      estimateRowSize={36}
    />
  )
}
