'use client'

import { useMemo } from 'react'

import { Ban, KeyRound, LogOut, Mail, MailX, ShieldCheck } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import type { ManagedUserRowFragment } from '#gql/graphql.js'
import type { CellContext, DataGridRefresh, SortingState } from '#ui/data-grid'

import { compactNodes } from '#cms/restore/use-compact-nodes.js'
import { Badge, BadgeList } from '#ui/badge'
import {
  DataGrid,
  createActionsColumn,
  createDataGridColumns,
  createUserColumn,
  useDataGridCount,
  createDateColumn,
} from '#ui/data-grid'

import {
  activityAction,
  defineRowAction,
  deleteAction,
  formatRowActions,
} from '../admin-grid.js'
import {
  isPendingInvite,
  roleMessages,
  statusMessages,
  statusVariants,
} from './user-status.js'
import { messages } from './users.lang.js'

export interface UserRowHandlers {
  onChangeRole: (user: ManagedUserRowFragment) => void
  onBan: (user: ManagedUserRowFragment) => void
  onUnban: (user: ManagedUserRowFragment) => void
  onRevokeSessions: (user: ManagedUserRowFragment) => void
  onResendInvite: (user: ManagedUserRowFragment) => void
  onRevokeInvite: (user: ManagedUserRowFragment) => void
  onDelete: (user: ManagedUserRowFragment) => void
  /** Opens the audit timeline filtered to the user; hidden when absent. */
  onShowActivity?: (user: ManagedUserRowFragment) => void
}

export interface UsersGridProps {
  users: readonly ManagedUserRowFragment[]
  handlers: UserRowHandlers
  /** The signed-in admin; their own row offers no self-targeting actions. */
  currentUserId: string | null
  loading: boolean
  loadingMore: boolean
  /** Server total, counted in the footer. */
  totalCount: number
  hasNextPage: boolean
  onLoadMore: () => void
  sorting: SortingState
  onSortingChange: (sorting: SortingState) => void
  refresh?: DataGridRefresh
}

type Cell = CellContext<ManagedUserRowFragment, unknown>

const ESTIMATE_ROW_SIZE = 56

function RoleCell({ row }: Cell) {
  const intl = useIntl()
  const { role } = row.original
  if (!role) return null
  return (
    <Badge variant={role === 'admin' ? 'info' : 'neutral'}>
      {intl.formatMessage(roleMessages[role])}
    </Badge>
  )
}

function StatusCell({ row }: Cell) {
  const intl = useIntl()
  const { status, banReason } = row.original
  if (!status) return null
  const banned = status === 'banned'
  return (
    <Badge
      variant={statusVariants[status]}
      solid={banned}
      title={(banned && banReason) || undefined}
    >
      {intl.formatMessage(statusMessages[status])}
    </Badge>
  )
}

function ProvidersCell({ row }: Cell) {
  const intl = useIntl()
  const { linkedProviderIds, hasPassword } = row.original
  const values = useMemo(() => {
    const providers = compactNodes(linkedProviderIds)
    return hasPassword
      ? [intl.formatMessage(messages.password), ...providers]
      : providers
  }, [linkedProviderIds, hasPassword, intl])
  return <BadgeList values={values} />
}

const roleAction = defineRowAction('role', <ShieldCheck />)
const resendAction = defineRowAction('resend', <Mail />)
const revokeInviteAction = defineRowAction(
  'revoke-invite',
  <MailX />,
  'destructive',
)
const sessionsAction = defineRowAction('sessions', <LogOut />)
const unbanAction = defineRowAction('unban', <KeyRound />)
const banAction = defineRowAction('ban', <Ban />, 'destructive')

function rowActions(
  user: ManagedUserRowFragment,
  self: boolean,
  handlers: UserRowHandlers,
  intl: IntlShape,
) {
  const activity = activityAction(
    messages.actionActivity,
    handlers.onShowActivity,
  )
  if (self) return formatRowActions(user, intl, [activity])
  const role = roleAction(messages.actionChangeRole, handlers.onChangeRole)
  if (isPendingInvite(user)) {
    return formatRowActions(user, intl, [
      role,
      resendAction(messages.actionResendInvite, handlers.onResendInvite),
      revokeInviteAction(messages.actionRevokeInvite, handlers.onRevokeInvite),
    ])
  }
  return formatRowActions(user, intl, [
    role,
    activity,
    sessionsAction(messages.actionRevokeSessions, handlers.onRevokeSessions),
    user.banned
      ? unbanAction(messages.actionUnban, handlers.onUnban)
      : banAction(messages.actionBan, handlers.onBan),
    deleteAction(messages.actionDelete, handlers.onDelete),
  ])
}

function userColumns(
  intl: IntlShape,
  currentUserId: string | null,
  handlers: UserRowHandlers,
) {
  return createDataGridColumns<ManagedUserRowFragment>([
    createUserColumn<ManagedUserRowFragment>({
      id: 'name',
      header: intl.formatMessage(messages.colUser),
      minSize: 200,
      user: (user) => user,
      secondary: (user) => user.email,
      accessorFn: (user) => user.name,
    }),
    {
      accessorKey: 'role',
      header: intl.formatMessage(messages.colRole),
      size: 120,
      cell: RoleCell,
    },
    {
      accessorKey: 'status',
      header: intl.formatMessage(messages.colStatus),
      size: 130,
      cell: StatusCell,
    },
    {
      id: 'providers',
      enableSorting: false,
      header: intl.formatMessage(messages.colProviders),
      size: 180,
      cell: ProvidersCell,
    },
    createDateColumn<ManagedUserRowFragment>({
      id: 'last_seen_at',
      accessorFn: (user) => user.lastSeenAt,
      sortDescFirst: true,
      header: intl.formatMessage(messages.colLastSeen),
    }),
    createDateColumn<ManagedUserRowFragment>({
      id: 'created_at',
      accessorFn: (user) => user.createdAt,
      sortDescFirst: true,
      header: intl.formatMessage(messages.colCreated),
    }),
    createActionsColumn<ManagedUserRowFragment>((user) =>
      rowActions(user, user.rowId === currentUserId, handlers, intl),
    ),
  ])
}

const rowId = (user: ManagedUserRowFragment) => user.rowId

export function UsersGrid({
  users,
  currentUserId,
  handlers,
  loading,
  loadingMore,
  totalCount,
  refresh,
  ...gridProps
}: UsersGridProps) {
  const intl = useIntl()
  const columns = useMemo(
    () => userColumns(intl, currentUserId, handlers),
    [intl, currentUserId, handlers],
  )
  const count = useDataGridCount(messages.userCount, totalCount)

  return (
    <DataGrid.Root<ManagedUserRowFragment>
      fill
      count={count}
      aria-label={intl.formatMessage(messages.gridLabel)}
      columns={columns}
      data={users as ManagedUserRowFragment[]}
      getRowId={rowId}
      fluidColumnId="name"
      manualSorting
      {...gridProps}
      isLoading={loading}
      {...refresh}
      isLoadingMore={loadingMore}
      estimateRowSize={ESTIMATE_ROW_SIZE}
      emptyState={intl.formatMessage(messages.empty)}
    />
  )
}
