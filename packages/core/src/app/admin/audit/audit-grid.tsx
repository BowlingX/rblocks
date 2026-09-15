'use client'

import { useMemo } from 'react'

import { FileDiff, Folder } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import type { AuditEventRowFragment } from '#gql/graphql.js'
import type { CellContext, RowAction, SortingState } from '#ui/data-grid'

import { Badge } from '#ui/badge'
import {
  DataGrid,
  createActionsColumn,
  createDataGridColumns,
  createUserColumn,
} from '#ui/data-grid'
import { inlineRow } from '#ui/shared/inline-row.js'
import { truncate } from '#ui/shared/truncate.js'
import { Text } from '#ui/text'

import layout from '../admin-layout.module.css'
import { DateTimeCell } from '../date-cell.js'
import {
  actionMessages,
  actionVariant,
  hasPublishDetail,
  isDraftEvent,
  targetHref,
  targetDetailOf,
  treeNodeOf,
} from './audit-event-format.js'
import { KindLabel } from './audit-kind-icon.js'
import { messages } from './audit.lang.js'
import styles from './audit.module.css'

export interface AuditGridProps {
  events: readonly AuditEventRowFragment[]
  loading: boolean
  loadingMore: boolean
  hasNextPage: boolean
  onLoadMore: () => void
  sorting: SortingState
  onSortingChange: (sorting: SortingState) => void
  onShowChanges: (event: AuditEventRowFragment) => void
}

type Cell = CellContext<AuditEventRowFragment, unknown>

const ESTIMATE_ROW_SIZE = 56

function KindCell({ row }: Cell) {
  const { targetKind } = row.original
  if (!targetKind) return null
  return (
    <Badge>
      <KindLabel kind={targetKind} />
    </Badge>
  )
}

function ActionCell({ row }: Cell) {
  const intl = useIntl()
  const event = row.original
  if (!event.action) return null
  return (
    <>
      <Badge variant={actionVariant(event.action)}>
        {intl.formatMessage(actionMessages[event.action])}
      </Badge>
      {isDraftEvent(event) ? (
        <Badge title={intl.formatMessage(messages.draftHint)}>
          {intl.formatMessage(messages.draft)}
        </Badge>
      ) : null}
    </>
  )
}

function TargetCell({ row }: Cell) {
  const intl = useIntl()
  const event = row.original
  const label = event.name ?? event.targetId
  if (!label) return null
  if (event.targetKind === 'publish' && !event.name) {
    return (
      <Text variant="secondary" size="sm">
        {intl.formatMessage(messages.detailNoComment)}
      </Text>
    )
  }
  const href = targetHref(event)
  const node = treeNodeOf(event)
  const detail = targetDetailOf(event)
  return (
    <span className={styles['target']}>
      <span className={inlineRow()} title={label}>
        {node?.nodeType === 'folder' ? (
          <Folder
            className={styles['kindIcon']}
            aria-label={intl.formatMessage(messages.folder)}
          />
        ) : null}
        <span className={truncate()}>
          {href ? <a href={href}>{label}</a> : label}
        </span>
      </span>
      {detail && detail !== label ? (
        <Text
          variant={node ? 'mono-secondary' : 'secondary'}
          size="sm"
          truncate
        >
          {detail}
        </Text>
      ) : null}
    </span>
  )
}

function rowActions(
  event: AuditEventRowFragment,
  onShowChanges: (event: AuditEventRowFragment) => void,
  intl: IntlShape,
): RowAction[] {
  if (!hasPublishDetail(event)) return []
  return [
    {
      id: 'changes',
      label: intl.formatMessage(messages.showChanges),
      icon: <FileDiff />,
      onSelect: () => onShowChanges(event),
    },
  ]
}

const rowId = (event: AuditEventRowFragment) => event.rowId

export function AuditGrid({
  events,
  loading,
  loadingMore,
  hasNextPage,
  onLoadMore,
  sorting,
  onSortingChange,
  onShowChanges,
}: AuditGridProps) {
  const intl = useIntl()

  const columns = useMemo(
    () =>
      createDataGridColumns<AuditEventRowFragment>([
        {
          id: 'occurred_at',
          accessorFn: (event) => event.occurredAt,
          sortDescFirst: true,
          header: intl.formatMessage(messages.colWhen),
          size: 170,
          cell: DateTimeCell,
        },
        createUserColumn<AuditEventRowFragment>({
          id: 'actor',
          header: intl.formatMessage(messages.colActor),
          size: 200,
          user: (event) => event.actor ?? null,
          fallbackLabel: () => intl.formatMessage(messages.system),
          accessorFn: (event) => event.actor?.name,
        }),
        {
          id: 'target_kind',
          accessorFn: (event) => event.targetKind,
          header: intl.formatMessage(messages.colKind),
          size: 140,
          cell: KindCell,
        },
        {
          id: 'action',
          accessorFn: (event) => event.action,
          header: intl.formatMessage(messages.colAction),
          size: 160,
          cell: ActionCell,
        },
        {
          id: 'target',
          enableSorting: false,
          header: intl.formatMessage(messages.colTarget),
          size: 360,
          cell: TargetCell,
        },
        createActionsColumn<AuditEventRowFragment>((event) =>
          rowActions(event, onShowChanges, intl),
        ),
      ]),
    [intl, onShowChanges],
  )

  return (
    <div className={layout['grid']}>
      <DataGrid.Root<AuditEventRowFragment>
        aria-label={intl.formatMessage(messages.gridLabel)}
        columns={columns}
        data={events as AuditEventRowFragment[]}
        getRowId={rowId}
        manualSorting
        sorting={sorting}
        onSortingChange={onSortingChange}
        isLoading={loading}
        isLoadingMore={loadingMore}
        hasNextPage={hasNextPage}
        onLoadMore={onLoadMore}
        estimateRowSize={ESTIMATE_ROW_SIZE}
        emptyState={intl.formatMessage(messages.empty)}
      />
    </div>
  )
}
