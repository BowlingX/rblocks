'use client'

import { useMemo } from 'react'

import { FileDiff } from 'lucide-react'
import { useIntl } from 'react-intl'

import type {
  HistoryEntryRow,
  HistoryGridRow,
  HistoryGroupRow,
} from '#cms/restore'

import { restoreRowAction } from '#editor/restore'
import {
  type RestoreGridDialogProps,
  RestoreGridDialog,
} from '#editor/restore/restore-grid-dialog.jsx'
import { Badge } from '#ui/badge'
import {
  type CellContext,
  ExpandToggle,
  createActionsColumn,
  createDataGridColumns,
  createUserColumn,
} from '#ui/data-grid'
import { inlineRow } from '#ui/shared/inline-row.js'
import { truncate } from '#ui/shared/truncate.js'
import {
  DATETIME_COMPACT_FORMAT,
  DATETIME_DISPLAY_FORMAT,
} from '#utils/format-datetime.js'

import { messages } from './history-dialog.lang.js'
import styles from './history-dialog.module.css'

const getRowId = (row: HistoryGridRow) =>
  row.kind === 'group' ? row.id : `entry:${row.rowId}`

const getSubRows = (row: HistoryGridRow) =>
  row.kind === 'group' ? row.subRows : undefined

function WhenCell({ row }: CellContext<HistoryGridRow, unknown>) {
  const intl = useIntl()
  const data = row.original
  return (
    <span className={inlineRow()}>
      <ExpandToggle row={row} />
      {data.kind === 'group' ? (
        <span className={styles['groupName']}>{data.variantName}</span>
      ) : (
        <span
          className={truncate()}
          title={intl.formatDate(data.createdAt, DATETIME_DISPLAY_FORMAT)}
        >
          {intl.formatDate(data.createdAt, DATETIME_COMPACT_FORMAT)}
        </span>
      )}
    </span>
  )
}

function CurrentBadgeCell({ row }: CellContext<HistoryGridRow, unknown>) {
  const intl = useIntl()
  const data = row.original
  if (data.kind !== 'entry' || !data.isCurrent) return null
  return (
    <Badge variant="success">{intl.formatMessage(messages.badgeCurrent)}</Badge>
  )
}

function ActionCell({ row }: CellContext<HistoryGridRow, unknown>) {
  const intl = useIntl()
  const data = row.original
  if (data.kind === 'group') return null
  return (
    <span>
      {intl.formatMessage(
        data.action === 'publish'
          ? messages.actionPublish
          : messages.actionUnpublish,
      )}
    </span>
  )
}

const isPublished = (row: HistoryGridRow): row is HistoryEntryRow =>
  row.kind === 'entry' && row.action === 'publish'

const COMPARE_ICON = <FileDiff />

export interface HistoryDialogViewProps extends RestoreGridDialogProps {
  groups: HistoryGroupRow[]
  loadedCount: number
  onRestore: (row: HistoryEntryRow) => void
  onCompare: (row: HistoryEntryRow) => void
}

function useHistoryColumns(
  onRestore: HistoryDialogViewProps['onRestore'],
  onCompare: HistoryDialogViewProps['onCompare'],
) {
  const intl = useIntl()
  return useMemo(
    () =>
      createDataGridColumns<HistoryGridRow>([
        {
          id: 'when',
          header: intl.formatMessage(messages.colWhen),
          minSize: 160,
          cell: WhenCell,
        },
        {
          id: 'status',
          header: intl.formatMessage(messages.colStatus),
          size: 104,
          cell: CurrentBadgeCell,
        },
        createUserColumn<HistoryGridRow>({
          id: 'createdBy',
          header: intl.formatMessage(messages.colCreatedBy),
          size: 150,
          user: (row) => (row.kind === 'entry' ? row.createdByUser : undefined),
        }),
        createUserColumn<HistoryGridRow>({
          id: 'by',
          header: intl.formatMessage(messages.colBy),
          size: 150,
          user: (row) =>
            row.kind === 'entry' ? row.publishedByUser : undefined,
          fallbackLabel: (row) =>
            row.kind === 'entry' ? row.publishedBy : undefined,
        }),
        {
          id: 'action',
          header: intl.formatMessage(messages.colAction),
          size: 120,
          cell: ActionCell,
        },
        createActionsColumn<HistoryGridRow>((row) =>
          isPublished(row)
            ? [
                {
                  id: 'compare',
                  label: intl.formatMessage(messages.compare),
                  icon: COMPARE_ICON,
                  onSelect: () => onCompare(row),
                },
                restoreRowAction(intl, () => onRestore(row)),
              ]
            : [],
        ),
      ]),
    [intl, onRestore, onCompare],
  )
}

export function HistoryDialogView({
  groups,
  onRestore,
  onCompare,
  ...props
}: HistoryDialogViewProps) {
  const columns = useHistoryColumns(onRestore, onCompare)

  return (
    <RestoreGridDialog<HistoryGridRow>
      {...props}
      messages={messages}
      countMessage={messages.versionCount}
      columns={columns}
      data={groups}
      getRowId={getRowId}
      getSubRows={getSubRows}
      fluidColumnId="when"
      enableSorting={false}
    />
  )
}
