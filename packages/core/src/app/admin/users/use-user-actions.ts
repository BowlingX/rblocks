'use client'

import { useCallback, useMemo } from 'react'

import type { TypedDocumentNode } from '@apollo/client'

import { useMutation } from '@apollo/client/react'
import { type MessageDescriptor, useIntl } from 'react-intl'

import type { ManagedUserRowFragment, UserRole } from '#gql/graphql.js'

import { useActionToast } from '#errors/use-action-toast.js'

import {
  AdminUsersQuery,
  BanUserMutation,
  DeleteUserMutation,
  ResendInviteMutation,
  RevokeInviteMutation,
  RevokeUserSessionsMutation,
  SetUserRoleMutation,
  UnbanUserMutation,
} from '../operations.js'
import { roleMessages } from './user-status.js'
import { messages } from './users.lang.js'

export interface RefetchTarget {
  query: typeof AdminUsersQuery
  variables: Record<string, unknown>
}

export interface BanInput {
  reason: string | null
  expiresAt: string | null
}

type UserMutation = TypedDocumentNode<unknown, { userId: string }>
type Run = (action: () => Promise<unknown>, title: string) => Promise<void>
type Describe = (user: ManagedUserRowFragment) => string

/** Mutations returning the row update the cached list themselves; only membership changes refetch. */
function useUserMutation(
  document: UserMutation,
  run: Run,
  describe: Describe,
  refetchQueries?: RefetchTarget[],
) {
  const [mutate] = useMutation(document, { refetchQueries })
  return useCallback(
    (user: ManagedUserRowFragment) =>
      run(() => mutate({ variables: { userId: user.rowId } }), describe(user)),
    [run, mutate, describe],
  )
}

/** Mutations of the users list; every one toasts its outcome. */
export function useUserActions(refetchQueries: RefetchTarget[]) {
  const intl = useIntl()
  const run = useActionToast(messages.failed)
  const describe = useCallback(
    (message: MessageDescriptor): Describe =>
      (user) =>
        intl.formatMessage(message, { name: user.name, email: user.email }),
    [intl],
  )

  const [setRoleMutation] = useMutation(SetUserRoleMutation)
  const [banMutation] = useMutation(BanUserMutation)

  const setRole = useCallback(
    (user: ManagedUserRowFragment, role: UserRole) =>
      run(
        () => setRoleMutation({ variables: { userId: user.rowId, role } }),
        intl.formatMessage(messages.roleChanged, {
          name: user.name,
          role: intl.formatMessage(roleMessages[role]),
        }),
      ),
    [run, setRoleMutation, intl],
  )
  const ban = useCallback(
    (user: ManagedUserRowFragment, input: BanInput) =>
      run(
        () => banMutation({ variables: { userId: user.rowId, ...input } }),
        describe(messages.userBanned)(user),
      ),
    [run, banMutation, describe],
  )
  const unban = useUserMutation(
    UnbanUserMutation,
    run,
    describe(messages.userUnbanned),
  )
  const revokeSessions = useUserMutation(
    RevokeUserSessionsMutation,
    run,
    describe(messages.sessionsRevoked),
  )
  const resendInvite = useUserMutation(
    ResendInviteMutation,
    run,
    describe(messages.inviteResent),
  )
  const revokeInvite = useUserMutation(
    RevokeInviteMutation,
    run,
    describe(messages.inviteRevoked),
    refetchQueries,
  )
  const deleteUser = useUserMutation(
    DeleteUserMutation,
    run,
    describe(messages.userDeleted),
    refetchQueries,
  )

  return useMemo(
    () => ({
      setRole,
      ban,
      unban,
      revokeSessions,
      resendInvite,
      revokeInvite,
      delete: deleteUser,
    }),
    [
      setRole,
      ban,
      unban,
      revokeSessions,
      resendInvite,
      revokeInvite,
      deleteUser,
    ],
  )
}
