'use client'

import { useMemo } from 'react'

import type { TypedDocumentNode } from '@apollo/client'

import { useApolloClient } from '@apollo/client/react'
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
/**
 * Mutations of the users list; every one toasts its outcome. Mutations
 * returning the row update the cached list themselves; only membership
 * changes refetch.
 */
export function useUserActions(refetchQueries: RefetchTarget[]) {
  const intl = useIntl()
  const run = useActionToast(messages.failed)
  const client = useApolloClient()

  return useMemo(() => {
    const titleFor = (
      message: MessageDescriptor,
      user: ManagedUserRowFragment,
    ) => intl.formatMessage(message, { name: user.name, email: user.email })
    const byUserId =
      (
        mutation: UserMutation,
        message: MessageDescriptor,
        refetch?: RefetchTarget[],
      ) =>
      (user: ManagedUserRowFragment) =>
        run(
          () =>
            client.mutate({
              mutation,
              variables: { userId: user.rowId },
              refetchQueries: refetch,
            }),
          titleFor(message, user),
        )

    return {
      setRole: (user: ManagedUserRowFragment, role: UserRole) =>
        run(
          () =>
            client.mutate({
              mutation: SetUserRoleMutation,
              variables: { userId: user.rowId, role },
            }),
          intl.formatMessage(messages.roleChanged, {
            name: user.name,
            role: intl.formatMessage(roleMessages[role]),
          }),
        ),
      ban: (user: ManagedUserRowFragment, input: BanInput) =>
        run(
          () =>
            client.mutate({
              mutation: BanUserMutation,
              variables: { userId: user.rowId, ...input },
            }),
          titleFor(messages.userBanned, user),
        ),
      unban: byUserId(UnbanUserMutation, messages.userUnbanned),
      revokeSessions: byUserId(
        RevokeUserSessionsMutation,
        messages.sessionsRevoked,
      ),
      resendInvite: byUserId(ResendInviteMutation, messages.inviteResent),
      revokeInvite: byUserId(
        RevokeInviteMutation,
        messages.inviteRevoked,
        refetchQueries,
      ),
      delete: byUserId(
        DeleteUserMutation,
        messages.userDeleted,
        refetchQueries,
      ),
    }
  }, [client, run, intl, refetchQueries])
}
