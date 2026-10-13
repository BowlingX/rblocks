'use client'

import { type ReactNode, useMemo } from 'react'

import { Pencil, Power, RefreshCw, ScrollText, Trash2 } from 'lucide-react'
import { type IntlShape, type MessageDescriptor, useIntl } from 'react-intl'

import type { OauthClientRowFragment } from '#gql/graphql.js'
import type { CellContext, DataGridRefresh } from '#ui/data-grid'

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

import { EnabledCell, IdCell } from '../cells.js'
import { messages } from './clients.lang.js'

type Kind = NonNullable<OauthClientRowFragment['kind']>

const kindMessages: Record<Kind, MessageDescriptor> = {
  machine: messages.kindMachine,
  app: messages.kindApp,
  self_registered: messages.kindSelfRegistered,
}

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
  /** Spins the refresh button while rows reload in the background, and refreshes them on click. */
  refresh?: DataGridRefresh
}

type ClientHandlers = Pick<
  ClientsGridProps,
  'onEdit' | 'onRotate' | 'onToggle' | 'onDelete' | 'onShowActivity'
>

function clientActions(
  client: OauthClientRowFragment,
  intl: IntlShape,
  handlers: ClientHandlers,
) {
  const { onEdit, onRotate, onToggle, onDelete, onShowActivity } = handlers
  return [
    ...(client.kind === 'self_registered'
      ? []
      : [
          {
            id: 'edit',
            label: intl.formatMessage(messages.actionEdit),
            icon: <Pencil />,
            onSelect: () => onEdit(client),
          },
        ]),
    ...(onShowActivity && client.kind === 'machine'
      ? [
          {
            id: 'activity',
            label: intl.formatMessage(messages.actionActivity),
            icon: <ScrollText />,
            onSelect: () => onShowActivity(client),
          },
        ]
      : []),
    ...(client.hasSecret
      ? [
          {
            id: 'rotate',
            label: intl.formatMessage(messages.actionRotate),
            icon: <RefreshCw />,
            onSelect: () => onRotate(client),
          },
        ]
      : []),
    {
      id: 'toggle',
      label: intl.formatMessage(
        client.disabled ? messages.actionEnable : messages.actionDisable,
      ),
      icon: <Power />,
      onSelect: () => onToggle(client),
    },
    {
      id: 'delete',
      label: intl.formatMessage(messages.actionDelete),
      icon: <Trash2 />,
      tone: 'destructive' as const,
      onSelect: () => onDelete(client),
    },
  ]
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
  const { redirectUris } = row.original
  const values = useMemo(
    () => (redirectUris ?? []).filter((uri): uri is string => uri !== null),
    [redirectUris],
  )
  return values.length > 0 ? <BadgeList values={values} /> : null
}

function ScopesCell({ row }: Cell) {
  const { scopes } = row.original
  const values = useMemo(
    () => (scopes ?? []).filter((scope): scope is string => scope !== null),
    [scopes],
  )
  return <BadgeList values={values} />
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
      createDataGridColumns<OauthClientRowFragment>([
        {
          accessorKey: 'name',
          header: intl.formatMessage(messages.colName),
          size: 160,
        },
        {
          id: 'clientId',
          accessorFn: (client) => client.clientId,
          header: intl.formatMessage(messages.colClientId),
          size: 180,
          cell: IdCell,
        },
        {
          id: 'kind',
          accessorFn: (client) => client.kind,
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
          id: 'redirectUris',
          accessorFn: (client) => client.redirectUris,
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
          clientActions(client, intl, {
            onEdit,
            onRotate,
            onToggle,
            onDelete,
            onShowActivity,
          }),
        ),
      ]),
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
