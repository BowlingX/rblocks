'use client'

import { useMemo } from 'react'

import { FileDiff, Folder } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import type { AuditEventRowFragment } from '#gql/graphql.js'
import type {
  CellContext,
  DataGridRefresh,
  RowAction,
  SortingState,
} from '#ui/data-grid'

import { useOptionalWorkspaceConfig } from '#app/workspace-config.jsx'
import { Badge } from '#ui/badge'
import {
  DataGrid,
  createActionsColumn,
  createDataGridColumns,
  createUserColumn,
  useDataGridCount,
  createDateColumn,
} from '#ui/data-grid'
import { inlineRow } from '#ui/shared/inline-row.js'
import { truncate } from '#ui/shared/truncate.js'
import { Text } from '#ui/text'

import {
  actionMessages,
  actionVariant,
  hasPublishDetail,
  isDraftEvent,
  targetHref,
  targetDetailOf,
  targetLabelOf,
  treeNodeOf,
} from './audit-event-format.js'
import { KindLabel } from './audit-kind-icon.js'
import { messages } from './audit.lang.js'
import styles from './audit.module.css'

export interface AuditGridProps {
  events: readonly AuditEventRowFragment[]
  loading: boolean
  loadingMore: boolean
  /** Server total, counted in the footer. */
  totalCount: number
  hasNextPage: boolean
  onLoadMore: () => void
  sorting: SortingState
  onSortingChange: (sorting: SortingState) => void
  onShowChanges: (event: AuditEventRowFragment) => void
  refresh?: DataGridRefresh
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

interface TargetProps {
  event: AuditEventRowFragment
  label: string
}

function TargetName({ event, label }: TargetProps) {
  const intl = useIntl()
  const href = targetHref(event)
  return (
    <span className={inlineRow()} title={label}>
      {treeNodeOf(event)?.nodeType === 'folder' ? (
        <Folder
          className={styles['kindIcon']}
          aria-label={intl.formatMessage(messages.folder)}
        />
      ) : null}
      <span className={truncate()}>
        {href ? <a href={href}>{label}</a> : label}
      </span>
    </span>
  )
}

function TargetDetail({ event, label }: TargetProps) {
  const detail = targetDetailOf(
    event,
    useOptionalWorkspaceConfig()?.collections,
  )
  if (!detail || detail === label) return null
  return (
    <Text
      variant={treeNodeOf(event) ? 'mono-secondary' : 'secondary'}
      size="sm"
      truncate
    >
      {detail}
    </Text>
  )
}

function TargetCell({ row }: Cell) {
  const intl = useIntl()
  const event = row.original
  if (event.targetKind === 'publish' && !event.name) {
    return (
      <Text variant="secondary" size="sm">
        {intl.formatMessage(messages.detailNoComment)}
      </Text>
    )
  }
  const name = event.name ?? event.targetId
  if (!name) return null
  const label = targetLabelOf(event, name, intl)
  return (
    <span className={styles['target']}>
      <TargetName event={event} label={label} />
      <TargetDetail event={event} label={label} />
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
  totalCount,
  hasNextPage,
  onLoadMore,
  sorting,
  onSortingChange,
  onShowChanges,
  refresh,
}: AuditGridProps) {
  const intl = useIntl()

  const columns = useMemo(
    () =>
      createDataGridColumns<AuditEventRowFragment>([
        createDateColumn<AuditEventRowFragment>({
          id: 'occurred_at',
          accessorFn: (event) => event.occurredAt,
          sortDescFirst: true,
          header: intl.formatMessage(messages.colWhen),
          withTime: true,
        }),
        createUserColumn<AuditEventRowFragment>({
          id: 'actor',
          header: intl.formatMessage(messages.colActor),
          user: (event) => event.actor ?? null,
          fallbackLabel: () => intl.formatMessage(messages.system),
          via: (event) =>
            event.viaClientId
              ? event.viaClient?.name || event.viaClientId
              : null,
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
          minSize: 200,
          cell: TargetCell,
        },
        createActionsColumn<AuditEventRowFragment>((event) =>
          rowActions(event, onShowChanges, intl),
        ),
      ]),
    [intl, onShowChanges],
  )

  const count = useDataGridCount(messages.eventCount, totalCount)

  return (
    <DataGrid.Root<AuditEventRowFragment>
      fill
      count={count}
      aria-label={intl.formatMessage(messages.gridLabel)}
      columns={columns}
      data={events as AuditEventRowFragment[]}
      getRowId={rowId}
      fluidColumnId="target"
      manualSorting
      sorting={sorting}
      onSortingChange={onSortingChange}
      isLoading={loading}
      {...refresh}
      isLoadingMore={loadingMore}
      hasNextPage={hasNextPage}
      onLoadMore={onLoadMore}
      estimateRowSize={ESTIMATE_ROW_SIZE}
      emptyState={intl.formatMessage(messages.empty)}
    />
  )
}
