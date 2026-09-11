'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { ManagedUserRowFragment } from '#gql/graphql.js'

import type { useUserActions } from './use-user-actions.js'

import { useKindConfirm } from '../use-kind-confirm.js'
import { messages } from './users.lang.js'

type UserActions = ReturnType<typeof useUserActions>

type ConfirmKind = Exclude<keyof UserActions, 'setRole' | 'ban'>

const COPY = {
  unban: {
    title: messages.confirmUnbanTitle,
    description: messages.confirmUnbanDescription,
    action: messages.actionUnban,
    destructive: false,
  },
  revokeSessions: {
    title: messages.confirmRevokeSessionsTitle,
    description: messages.confirmRevokeSessionsDescription,
    action: messages.actionRevokeSessions,
    destructive: false,
  },
  resendInvite: {
    title: messages.confirmResendTitle,
    description: messages.confirmResendDescription,
    action: messages.actionResendInvite,
    destructive: false,
  },
  revokeInvite: {
    title: messages.confirmRevokeInviteTitle,
    description: messages.confirmRevokeInviteDescription,
    action: messages.actionRevokeInvite,
    destructive: true,
  },
  delete: {
    title: messages.confirmDeleteTitle,
    description: messages.confirmDeleteDescription,
    action: messages.actionDelete,
    destructive: true,
  },
} as const

/** One confirm dialog for every user action that needs a second look; returns the props to render it with. */
export function useUserConfirm(actions: UserActions) {
  const intl = useIntl()
  const run = useCallback(
    (kind: ConfirmKind, user: ManagedUserRowFragment) => actions[kind](user),
    [actions],
  )
  const confirm = useKindConfirm<ConfirmKind, ManagedUserRowFragment>(run)
  const { request } = confirm
  const handlers = useMemo(
    () => ({
      onUnban: request('unban'),
      onRevokeSessions: request('revokeSessions'),
      onResendInvite: request('resendInvite'),
      onRevokeInvite: request('revokeInvite'),
      onDelete: request('delete'),
    }),
    [request],
  )

  const copy = confirm.pending ? COPY[confirm.pending.kind] : null
  const values = {
    name: confirm.pending?.item.name ?? '',
    email: confirm.pending?.item.email ?? '',
  }
  const dialog = {
    open: confirm.open,
    onOpenChange: confirm.onOpenChange,
    onOpenChangeComplete: confirm.onOpenChangeComplete,
    onConfirm: confirm.onConfirm,
    title: copy ? intl.formatMessage(copy.title, values) : '',
    description: copy ? intl.formatMessage(copy.description) : null,
    confirmLabel: copy ? intl.formatMessage(copy.action) : undefined,
    variant: copy?.destructive
      ? ('destructive' as const)
      : ('default' as const),
  }
  return { handlers, dialog }
}
