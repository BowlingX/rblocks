'use client'

import {
  type MouseEvent,
  createContext,
  use,
  useCallback,
  useMemo,
} from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'
import { Link } from 'react-router'

import type { ReferenceKind } from '#gql/graphql.js'

import { BadgeList } from '#app/admin/badge-list.jsx'
import { workspaceBasePath } from '#app/routes/editor/workspace-path.js'
import { Badge } from '#ui/badge'
import { CopyTextButton } from '#ui/copy-button'
import {
  type CellContext,
  DataGrid,
  createDataGridColumns,
  useDataGridCount,
} from '#ui/data-grid'
import { truncate } from '#ui/shared/truncate.js'
import { Text } from '#ui/text'

import type { UsageRow } from './group-usages.js'

import { messages } from './references.lang.js'
import styles from './usage-grid.module.css'

const KIND_MESSAGES: Record<ReferenceKind, MessageDescriptor> = {
  asset: messages.kindAsset,
  link: messages.kindLink,
  symbol: messages.kindSymbol,
}

type Cell = CellContext<UsageRow, unknown>

const getRowId = (row: UsageRow) => row.variantId

const NavigateContext = createContext<(() => void) | undefined>(undefined)

function isPlainClick(event: MouseEvent) {
  return (
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  )
}

function DocumentCell({ row }: Cell) {
  const intl = useIntl()
  const onNavigate = use(NavigateContext)
  const { location, variantId } = row.original
  const name = location?.name || intl.formatMessage(messages.untitled)
  const to = useMemo(
    () =>
      location && {
        pathname: workspaceBasePath(location.kind, location.treeRowId),
        search: `?${new URLSearchParams({ v: variantId })}`,
      },
    [location, variantId],
  )
  const handleClick = useCallback(
    (event: MouseEvent) => {
      if (isPlainClick(event)) onNavigate?.()
    },
    [onNavigate],
  )
  return (
    <span className={styles['documentCell']}>
      <span className={truncate()} title={name}>
        {to ? (
          <Link to={to} onClick={handleClick}>
            {name}
          </Link>
        ) : (
          name
        )}
      </span>
      {location?.slugPath ? (
        <Text variant="mono-secondary" size="sm" truncate>
          {location.slugPath}
        </Text>
      ) : null}
    </span>
  )
}

function KindCell({ row }: Cell) {
  const intl = useIntl()
  const labels = useMemo(
    () =>
      row.original.kinds.map((kind) => intl.formatMessage(KIND_MESSAGES[kind])),
    [intl, row.original.kinds],
  )
  return <BadgeList values={labels} />
}

function StateCell({ row }: Cell) {
  const intl = useIntl()
  const { inDraft, inPublished } = row.original
  return (
    <span className={styles['badges']}>
      {inPublished ? (
        <Badge variant="success">
          {intl.formatMessage(messages.inPublished)}
        </Badge>
      ) : null}
      {inDraft ? <Badge>{intl.formatMessage(messages.inDraft)}</Badge> : null}
    </span>
  )
}

function TargetCell({ row }: Cell) {
  return <BadgeList values={row.original.targets} />
}

export interface UsageGridProps {
  rows: readonly UsageRow[]
  loading?: boolean
  hasNextPage?: boolean
  loadingMore?: boolean
  onLoadMore?: () => void
  /** References on the server; the footer counts loaded of total. */
  totalCount?: number
  /** Loaded references; a row groups the references of one variant. */
  loadedCount?: number
  /** Called on a plain click on a document link, e.g. to close the hosting dialog. */
  onNavigate?: () => void
}

/** Documents that reference something, one row per variant, with links into the editor. */
export function UsageGrid({
  rows,
  loading = false,
  hasNextPage = false,
  loadingMore = false,
  onLoadMore,
  totalCount,
  loadedCount,
  onNavigate,
}: UsageGridProps) {
  const intl = useIntl()
  const showTargets = useMemo(
    () => new Set(rows.flatMap((row) => row.targets)).size > 1,
    [rows],
  )
  const documentIds = useMemo(
    () => [...new Set(rows.flatMap((row) => row.location?.documentId ?? []))],
    [rows],
  )

  const copyValue = useCallback(() => documentIds.join('\n'), [documentIds])

  const count = useDataGridCount(
    messages.referenceCount,
    totalCount,
    loadedCount,
  )

  const columns = useMemo(
    () =>
      createDataGridColumns<UsageRow>([
        {
          id: 'document',
          accessorFn: (row) => row.location?.name,
          header: intl.formatMessage(messages.colDocument),
          minSize: 200,
          cell: DocumentCell,
        },
        {
          id: 'variant',
          accessorFn: (row) => row.variantName,
          header: intl.formatMessage(messages.colVariant),
          size: 140,
        },
        {
          id: 'kind',
          enableSorting: false,
          header: intl.formatMessage(messages.colKind),
          size: 140,
          cell: KindCell,
        },
        {
          id: 'state',
          enableSorting: false,
          header: intl.formatMessage(messages.colState),
          size: 170,
          cell: StateCell,
        },
        ...(showTargets
          ? [
              {
                id: 'target',
                enableSorting: false,
                header: intl.formatMessage(messages.colTarget),
                size: 180,
                cell: TargetCell,
              },
            ]
          : []),
      ]),
    [intl, showTargets],
  )

  return (
    <NavigateContext value={onNavigate}>
      <DataGrid.Root<UsageRow>
        aria-label={intl.formatMessage(messages.gridLabel)}
        className={styles['grid']}
        columns={columns}
        data={rows as UsageRow[]}
        getRowId={getRowId}
        fluidColumnId="document"
        estimateRowSize={48}
        isLoading={loading}
        onLoadMore={onLoadMore}
        hasNextPage={hasNextPage}
        isLoadingMore={loadingMore}
        emptyState={intl.formatMessage(messages.empty)}
        count={count}
        footerActions={
          <CopyTextButton
            size="sm"
            variant="ghost"
            disabled={documentIds.length === 0}
            value={copyValue}
          >
            {intl.formatMessage(messages.copyIds)}
          </CopyTextButton>
        }
      />
    </NavigateContext>
  )
}
