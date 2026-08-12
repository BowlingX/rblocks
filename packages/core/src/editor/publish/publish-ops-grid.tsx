'use client'

import { createContext, useCallback, useContext, useMemo } from 'react'

import { FileEdit } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { PublishOp } from '#cms/publish'

import { RestoreActionButton } from '#editor/restore'
import {
  type CellContext,
  DataGrid,
  type RowSelectionState,
  createDataGridColumns,
  createUserColumn,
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

interface PublishOpActions {
  onRestoreDelete: (op: PublishOp) => void
  restoringOpId: string | null
}

const PublishOpActionsContext = createContext<PublishOpActions | null>(null)

function ActionsCell({ row }: CellContext<PublishOp, unknown>) {
  const ctx = useContext(PublishOpActionsContext)
  const op = row.original
  const onRestoreDelete = ctx?.onRestoreDelete
  const handleClick = useCallback(
    () => onRestoreDelete?.(op),
    [onRestoreDelete, op],
  )
  if (op.operation !== 'delete' || !onRestoreDelete) return null
  const busy = ctx?.restoringOpId === op.rowId
  return <RestoreActionButton busy={busy} onClick={handleClick} />
}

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
  /** When provided together with `onSelectionChange`, rows are selectable via a checkbox column. */
  selection?: RowSelectionState
  onSelectionChange?: (selection: RowSelectionState) => void
  /** When provided, `delete` rows gain an inline "Restore" action that un-deletes the node. */
  onRestoreDelete?: (op: PublishOp) => void
  /** Row id of the delete op currently being restored, if any. */
  restoringOpId?: string | null
}

export function PublishOpsGrid({
  ops,
  loading,
  selection,
  onSelectionChange,
  onRestoreDelete,
  restoringOpId = null,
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
        createUserColumn<PublishOp>({
          id: 'by',
          header: intl.formatMessage(messages.colBy),
          size: 150,
          user: (op) => op.createdByUser,
        }),
        ...(onRestoreDelete
          ? createDataGridColumns<PublishOp>([
              {
                id: 'actions',
                header: intl.formatMessage(messages.colActions),
                enableSorting: false,
                size: 110,
                cell: ActionsCell,
              },
            ])
          : []),
      ]),
    [intl, onRestoreDelete],
  )

  const actions = useMemo<PublishOpActions | null>(
    () => (onRestoreDelete ? { onRestoreDelete, restoringOpId } : null),
    [onRestoreDelete, restoringOpId],
  )

  const grid = (
    <DataGrid.Root<PublishOp>
      aria-label={intl.formatMessage(messages.gridLabel)}
      className={styles['grid']}
      columns={columns}
      data={ops}
      getRowId={getRowId}
      enableRowSelection={onSelectionChange != null}
      rowSelection={selection}
      onRowSelectionChange={onSelectionChange}
      isLoading={loading}
      emptyState={intl.formatMessage(messages.empty)}
      estimateRowSize={36}
    />
  )

  if (!actions) return grid

  return (
    <PublishOpActionsContext.Provider value={actions}>
      {grid}
    </PublishOpActionsContext.Provider>
  )
}
