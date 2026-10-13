'use client'

import { useMemo } from 'react'

import {
  Ban,
  KeyRound,
  LogOut,
  Mail,
  MailX,
  ScrollText,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import type { ManagedUserRowFragment } from '#gql/graphql.js'
import type {
  CellContext,
  DataGridRefresh,
  RowAction,
  SortingState,
} from '#ui/data-grid'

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
  /** Spins the refresh button while rows reload in the background, and refreshes them on click. */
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
  return (
    <Badge
      variant={statusVariants[status]}
      solid={status === 'banned'}
      title={banReason ?? undefined}
    >
      {intl.formatMessage(statusMessages[status])}
    </Badge>
  )
}

function ProvidersCell({ row }: Cell) {
  const intl = useIntl()
  const { linkedProviderIds, hasPassword } = row.original
  const values = useMemo(() => {
    const providers = (linkedProviderIds ?? []).filter(
      (id): id is string => id !== null,
    )
    return hasPassword
      ? [intl.formatMessage(messages.password), ...providers]
      : providers
  }, [linkedProviderIds, hasPassword, intl])
  return <BadgeList values={values} />
}

function activityActions(
  user: ManagedUserRowFragment,
  handlers: UserRowHandlers,
  intl: IntlShape,
): RowAction[] {
  const { onShowActivity } = handlers
  if (!onShowActivity) return []
  return [
    {
      id: 'activity',
      label: intl.formatMessage(messages.actionActivity),
      icon: <ScrollText />,
      onSelect: () => onShowActivity(user),
    },
  ]
}

function rowActions(
  user: ManagedUserRowFragment,
  self: boolean,
  handlers: UserRowHandlers,
  intl: IntlShape,
): RowAction[] {
  const activity = activityActions(user, handlers, intl)
  if (self) return activity
  const changeRole: RowAction = {
    id: 'role',
    label: intl.formatMessage(messages.actionChangeRole),
    icon: <ShieldCheck />,
    onSelect: () => handlers.onChangeRole(user),
  }
  if (isPendingInvite(user)) {
    return [
      changeRole,
      {
        id: 'resend',
        label: intl.formatMessage(messages.actionResendInvite),
        icon: <Mail />,
        onSelect: () => handlers.onResendInvite(user),
      },
      {
        id: 'revoke-invite',
        label: intl.formatMessage(messages.actionRevokeInvite),
        icon: <MailX />,
        tone: 'destructive',
        onSelect: () => handlers.onRevokeInvite(user),
      },
    ]
  }
  return [
    changeRole,
    ...activity,
    {
      id: 'sessions',
      label: intl.formatMessage(messages.actionRevokeSessions),
      icon: <LogOut />,
      onSelect: () => handlers.onRevokeSessions(user),
    },
    user.banned
      ? {
          id: 'unban',
          label: intl.formatMessage(messages.actionUnban),
          icon: <KeyRound />,
          onSelect: () => handlers.onUnban(user),
        }
      : {
          id: 'ban',
          label: intl.formatMessage(messages.actionBan),
          icon: <Ban />,
          tone: 'destructive',
          onSelect: () => handlers.onBan(user),
        },
    {
      id: 'delete',
      label: intl.formatMessage(messages.actionDelete),
      icon: <Trash2 />,
      tone: 'destructive',
      onSelect: () => handlers.onDelete(user),
    },
  ]
}

const rowId = (user: ManagedUserRowFragment) => user.rowId

export function UsersGrid({
  users,
  currentUserId,
  loading,
  loadingMore,
  totalCount,
  hasNextPage,
  onLoadMore,
  sorting,
  onSortingChange,
  handlers,
  refresh,
}: UsersGridProps) {
  const intl = useIntl()

  const columns = useMemo(
    () =>
      createDataGridColumns<ManagedUserRowFragment>([
        createUserColumn<ManagedUserRowFragment>({
          id: 'name',
          header: intl.formatMessage(messages.colUser),
          minSize: 200,
          user: (user) => user,
          secondary: (user) => user.email,
          accessorFn: (user) => user.name,
        }),
        {
          id: 'role',
          accessorFn: (user) => user.role,
          header: intl.formatMessage(messages.colRole),
          size: 120,
          cell: RoleCell,
        },
        {
          id: 'status',
          accessorFn: (user) => user.status,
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
      ]),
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
