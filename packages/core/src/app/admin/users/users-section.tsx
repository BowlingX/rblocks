'use client'

import { useMemo } from 'react'

import { UserPlus } from 'lucide-react'
import { useIntl } from 'react-intl'

import { useSession } from '#app/auth/client.jsx'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { ListToolbar } from '#ui/list-toolbar'
import { SearchInput } from '#ui/search-input'

import layout from '../admin-layout.module.css'
import { BanUserDialog } from './ban-user-dialog.js'
import { ChangeRoleDialog } from './change-role-dialog.js'
import { InviteUserDialog } from './invite-user-dialog.js'
import { useAdminUsers } from './use-admin-users.js'
import { useUserActions } from './use-user-actions.js'
import { useUserConfirm } from './use-user-confirm.js'
import { useUserDialogs } from './use-user-dialogs.js'
import { UsersGrid } from './users-grid.js'
import { messages } from './users.lang.js'

export function UsersSection() {
  const intl = useIntl()
  const { data: session } = useSession()
  const list = useAdminUsers()
  const actions = useUserActions(list.refetchQueries)
  const confirm = useUserConfirm(actions)
  const dialogs = useUserDialogs()
  const handlers = useMemo(
    () => ({
      ...confirm.handlers,
      onChangeRole: dialogs.openRole,
      onBan: dialogs.openBan,
    }),
    [confirm.handlers, dialogs.openRole, dialogs.openBan],
  )
  const summary =
    list.loading && list.users.length === 0
      ? null
      : intl.formatMessage(messages.userCount, { count: list.totalCount })

  return (
    <div className={layout['section']}>
      <ListToolbar
        search={
          <SearchInput
            value={list.query}
            onValueChange={list.setQuery}
            placeholder={intl.formatMessage(messages.searchPlaceholder)}
            aria-label={intl.formatMessage(messages.searchLabel)}
          />
        }
        summary={summary}
        actions={
          <Button
            variant="primary"
            size="sm"
            startIcon={<UserPlus />}
            onClick={dialogs.openInvite}
          >
            {intl.formatMessage(messages.invite)}
          </Button>
        }
      />
      <UsersGrid
        users={list.users}
        currentUserId={session?.user.id ?? null}
        loading={list.loading}
        loadingMore={list.loadingMore}
        hasNextPage={list.hasNextPage}
        onLoadMore={list.loadMore}
        sorting={list.sorting}
        onSortingChange={list.setSorting}
        handlers={handlers}
      />
      <InviteUserDialog
        open={dialogs.open && dialogs.kind === 'invite'}
        onClose={dialogs.close}
        onOpenChangeComplete={dialogs.onOpenChangeComplete}
        refetchQueries={list.refetchQueries}
      />
      <ChangeRoleDialog
        open={dialogs.open && dialogs.kind === 'role'}
        user={dialogs.kind === 'role' ? dialogs.user : null}
        onClose={dialogs.close}
        onOpenChangeComplete={dialogs.onOpenChangeComplete}
        onSubmit={actions.setRole}
      />
      <BanUserDialog
        open={dialogs.open && dialogs.kind === 'ban'}
        user={dialogs.kind === 'ban' ? dialogs.user : null}
        onClose={dialogs.close}
        onOpenChangeComplete={dialogs.onOpenChangeComplete}
        onSubmit={actions.ban}
      />
      <Dialog.Confirm {...confirm.dialog} />
    </div>
  )
}
