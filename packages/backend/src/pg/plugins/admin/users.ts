import { SafeError, type Step } from 'postgraphile/grafast'

import type {
  MutationInviteUserArgs,
  MutationResendInviteArgs,
} from '#gql-types.js'

import {
  InviteError,
  inviteUser,
  resendInvite,
} from '#lib/users/invite-user.js'

import type { TypedFieldArgs } from '../../types.js'
import type { WithAdmin } from './context.js'

import { audit } from './context.js'
import { validateInviteInput } from './validation.js'

function asSafeError(error: unknown) {
  if (error instanceof InviteError) {
    return new SafeError(error.message, { code: error.code })
  }
  return error
}

export function userMutations(withAdmin: WithAdmin) {
  return {
    inviteUser(
      _$root: Step,
      fieldArgs: TypedFieldArgs<MutationInviteUserArgs>,
    ) {
      return withAdmin(
        fieldArgs.getRaw('input'),
        async (client, raw, { auth, authPool }) => {
          const input = validateInviteInput(raw)
          try {
            const { userId } = await inviteUser(auth, authPool, input)
            await audit(client, 'USER_INVITED', {
              userId,
              detail: { email: input.email, role: input.role },
            })
            return { userId }
          } catch (error) {
            throw asSafeError(error)
          }
        },
      )
    },
    resendInvite(
      _$root: Step,
      fieldArgs: TypedFieldArgs<MutationResendInviteArgs>,
    ) {
      return withAdmin(
        fieldArgs.getRaw('userId'),
        async (client, userId, { auth, authPool }) => {
          try {
            await resendInvite(auth, authPool, userId)
          } catch (error) {
            throw asSafeError(error)
          }
          await audit(client, 'INVITE_RESENT', { userId })
          return { userId }
        },
      )
    },
  }
}
