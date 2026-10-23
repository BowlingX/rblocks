'use client'

import { type ReactNode, useMemo } from 'react'

import { RefreshCw } from 'lucide-react'
import { type IntlShape, type MessageDescriptor, useIntl } from 'react-intl'

import type { OauthClientRowFragment } from '#gql/graphql.js'
import type { CellContext, DataGridRefresh } from '#ui/data-grid'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'
import { Badge, BadgeList } from '#ui/badge'
import {
  DataGrid,
  createActionsColumn,
  createDataGridColumns,
  createUserColumn,
  useDataGridCount,
  createDateColumn,
} from '#ui/data-grid'
import { EmptyState } from '#ui/empty-state'

import {
  activityAction,
  defineRowAction,
  deleteAction,
  editAction,
  formatRowActions,
  toggleAction,
} from '../admin-grid.js'
import { EnabledCell, IdCell } from '../cells.js'
import { messages } from './clients.lang.js'

type Kind = NonNullable<OauthClientRowFragment['kind']>

const kindMessages: Record<Kind, MessageDescriptor> = {
  machine: messages.kindMachine,
  app: messages.kindApp,
  self_registered: messages.kindSelfRegistered,
  resource_server: messages.kindResourceServer,
}

const READ_ONLY_KINDS: ReadonlySet<Kind | null | undefined> = new Set([
  'self_registered',
  'resource_server',
])

export interface ClientsGridProps {
  clients: readonly OauthClientRowFragment[]
  loading: boolean
  onEdit: (client: OauthClientRowFragment) => void
  onRotate: (client: OauthClientRowFragment) => void
  onToggle: (client: OauthClientRowFragment) => void
  onDelete: (client: OauthClientRowFragment) => void
  /** Opens the audit timeline of a machine client; hidden when absent. */
  onShowActivity?: (client: OauthClientRowFragment) => void
  emptyAction?: ReactNode
  refresh?: DataGridRefresh
}

type ClientHandlers = Pick<
  ClientsGridProps,
  'onEdit' | 'onRotate' | 'onToggle' | 'onDelete' | 'onShowActivity'
>

const rotateAction = defineRowAction('rotate', <RefreshCw />)

function clientActions(
  client: OauthClientRowFragment,
  intl: IntlShape,
  { onEdit, onRotate, onToggle, onDelete, onShowActivity }: ClientHandlers,
) {
  return formatRowActions(client, intl, [
    !READ_ONLY_KINDS.has(client.kind) &&
      editAction(messages.actionEdit, onEdit),
    client.kind === 'machine' &&
      activityAction(messages.actionActivity, onShowActivity),
    client.hasSecret && rotateAction(messages.actionRotate, onRotate),
    toggleAction(
      client.disabled ? messages.actionEnable : messages.actionDisable,
      onToggle,
    ),
    deleteAction(messages.actionDelete, onDelete),
  ])
}

type Cell = CellContext<OauthClientRowFragment, unknown>

function KindCell({ row }: Cell) {
  const intl = useIntl()
  const { kind } = row.original
  if (!kind) return null
  return (
    <Badge variant={kind === 'machine' ? 'info' : 'neutral'}>
      {intl.formatMessage(kindMessages[kind])}
    </Badge>
  )
}

function RedirectsCell({ row }: Cell) {
  const values = useCompactNodes(row.original.redirectUris)
  return values.length > 0 ? <BadgeList values={values} /> : null
}

function ScopesCell({ row }: Cell) {
  const values = useCompactNodes(row.original.scopes)
  return <BadgeList values={values} />
}

function clientColumns(intl: IntlShape, handlers: ClientHandlers) {
  return createDataGridColumns<OauthClientRowFragment>([
    {
      accessorKey: 'name',
      header: intl.formatMessage(messages.colName),
      size: 160,
    },
    {
      accessorKey: 'clientId',
      header: intl.formatMessage(messages.colClientId),
      size: 180,
      cell: IdCell,
    },
    {
      accessorKey: 'kind',
      header: intl.formatMessage(messages.colKind),
      size: 130,
      cell: KindCell,
    },
    {
      id: 'scopes',
      enableSorting: false,
      header: intl.formatMessage(messages.colScopes),
      size: 180,
      cell: ScopesCell,
    },
    {
      id: 'disabled',
      accessorFn: (client) => !client.disabled,
      header: intl.formatMessage(messages.colStatus),
      size: 110,
      cell: EnabledCell,
    },
    createUserColumn<OauthClientRowFragment>({
      id: 'owner',
      header: intl.formatMessage(messages.colOwner),
      size: 160,
      user: (client) => client.owner,
    }),
    {
      accessorKey: 'redirectUris',
      header: intl.formatMessage(messages.colRedirects),
      minSize: 160,
      enableSorting: false,
      cell: RedirectsCell,
    },
    createDateColumn<OauthClientRowFragment>({
      id: 'createdAt',
      accessorFn: (client) => client.createdAt,
      header: intl.formatMessage(messages.colCreated),
    }),
    createActionsColumn<OauthClientRowFragment>((client) =>
      clientActions(client, intl, handlers),
    ),
  ])
}

const rowId = (client: OauthClientRowFragment) => client.clientId

export function ClientsGrid({
  clients,
  loading,
  onEdit,
  onRotate,
  onToggle,
  onDelete,
  onShowActivity,
  emptyAction,
  refresh,
}: ClientsGridProps) {
  const intl = useIntl()
  const columns = useMemo(
    () =>
      clientColumns(intl, {
        onEdit,
        onRotate,
        onToggle,
        onDelete,
        onShowActivity,
      }),
    [intl, onEdit, onRotate, onToggle, onDelete, onShowActivity],
  )
  const count = useDataGridCount(messages.clientCount)

  return (
    <DataGrid.Root<OauthClientRowFragment>
      fill
      count={count}
      aria-label={intl.formatMessage(messages.gridLabel)}
      columns={columns}
      data={clients as OauthClientRowFragment[]}
      getRowId={rowId}
      fluidColumnId="redirectUris"
      isLoading={loading}
      {...refresh}
      emptyState={
        <EmptyState
          title={intl.formatMessage(messages.emptyTitle)}
          description={intl.formatMessage(messages.emptyDescription)}
          action={emptyAction}
        />
      }
    />
  )
}
