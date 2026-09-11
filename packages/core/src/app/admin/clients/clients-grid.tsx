'use client'

import { type ReactNode, useMemo } from 'react'

import { Power, RefreshCw, Trash2 } from 'lucide-react'
import { type MessageDescriptor, useIntl } from 'react-intl'

import type { OauthClientRowFragment } from '#gql/graphql.js'
import type { CellContext } from '#ui/data-grid'

import { Badge } from '#ui/badge'
import {
  DataGrid,
  createActionsColumn,
  createDataGridColumns,
  createUserColumn,
} from '#ui/data-grid'
import { EmptyState } from '#ui/empty-state'

import { BadgeList } from '../badge-list.js'
import { EnabledCell, IdCell } from '../cells.js'
import { DateCell } from '../date-cell.js'
import styles from '../styles.module.css'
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
  onRotate: (client: OauthClientRowFragment) => void
  onToggle: (client: OauthClientRowFragment) => void
  onDelete: (client: OauthClientRowFragment) => void
  emptyAction?: ReactNode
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
  onRotate,
  onToggle,
  onDelete,
  emptyAction,
}: ClientsGridProps) {
  const intl = useIntl()
  const columns = useMemo(
    () =>
      createDataGridColumns<OauthClientRowFragment>([
        {
          accessorKey: 'name',
          header: intl.formatMessage(messages.colName),
          size: 180,
        },
        {
          id: 'clientId',
          accessorFn: (client) => client.clientId,
          header: intl.formatMessage(messages.colClientId),
          size: 220,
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
          size: 220,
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
          id: 'createdAt',
          accessorFn: (client) => client.createdAt,
          header: intl.formatMessage(messages.colCreated),
          size: 130,
          cell: DateCell,
        },
        createActionsColumn<OauthClientRowFragment>((client) => [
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
        ]),
      ]),
    [intl, onRotate, onToggle, onDelete],
  )

  return (
    <div className={styles['grid']}>
      <DataGrid.Root<OauthClientRowFragment>
        aria-label={intl.formatMessage(messages.gridLabel)}
        columns={columns}
        data={clients as OauthClientRowFragment[]}
        getRowId={rowId}
        isLoading={loading}
        emptyState={
          <EmptyState
            title={intl.formatMessage(messages.emptyTitle)}
            description={intl.formatMessage(messages.emptyDescription)}
            action={emptyAction}
          />
        }
      />
    </div>
  )
}
