'use client'

import { useCallback, useMemo } from 'react'

import type { ManagedUserRowFragment } from '#gql/graphql.js'

import type { ConfirmCopy } from '../use-kind-confirm.js'
import type { useUserActions } from './use-user-actions.js'

import { useKindConfirm } from '../use-kind-confirm.js'
import { messages } from './users.lang.js'

type UserActions = ReturnType<typeof useUserActions>

type ConfirmKind = Exclude<keyof UserActions, 'setRole' | 'ban'>

const COPY: Record<ConfirmKind, ConfirmCopy> = {
  unban: {
    title: messages.confirmUnbanTitle,
    description: messages.confirmUnbanDescription,
    action: messages.actionUnban,
  },
  revokeSessions: {
    title: messages.confirmRevokeSessionsTitle,
    description: messages.confirmRevokeSessionsDescription,
    action: messages.actionRevokeSessions,
  },
  resendInvite: {
    title: messages.confirmResendTitle,
    description: messages.confirmResendDescription,
    action: messages.actionResendInvite,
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
}

const userValues = (user: ManagedUserRowFragment) => ({
  name: user.name,
  email: user.email,
})

/** One confirm dialog for every user action that needs a second look; returns the props to render it with. */
export function useUserConfirm(actions: UserActions) {
  const run = useCallback(
    (kind: ConfirmKind, user: ManagedUserRowFragment) => actions[kind](user),
    [actions],
  )
  const confirm = useKindConfirm(COPY, run, userValues)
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

  return { handlers, dialog: confirm.dialog }
}
