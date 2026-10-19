import { ErrorCode } from '@rblocks/core/errors'
import { lambda, SafeError, type Step } from 'postgraphile/grafast'

import type {
  MutationCreateOauthClientArgs,
  MutationRotateClientSecretArgs,
  MutationUpdateOauthClientArgs,
} from '#gql-types.js'
import type { OauthClientSpec } from '#lib/oauth-clients/schema.js'
import type { Actor } from '#lib/pg-actor.js'
import type { TypedFieldArgs } from '#pg/types.js'

import {
  createAuthorizationCodeClient,
  createMachineClient,
} from '#lib/oauth-clients/create-client.js'
import {
  ClientFieldError,
  isClientInputError,
} from '#lib/oauth-clients/errors.js'
import { rotateClientSecret } from '#lib/oauth-clients/rotate-secret.js'
import { updateOauthClient } from '#lib/oauth-clients/update-client.js'

import type { WithAdmin } from './context.js'

import { invalidInput } from '../validation.js'
import {
  validateOauthClientInput,
  validateOauthClientUpdate,
} from './validation.js'

/** Only the validation failures are safe to surface; anything else would leak driver internals. */
function asSafeError(error: unknown) {
  if (error instanceof ClientFieldError) {
    return invalidInput([{ path: [error.field], message: error.message }])
  }
  return isClientInputError(error) ? new SafeError(error.message) : error
}

function createClient(
  pool: Parameters<typeof createMachineClient>[0],
  input: OauthClientSpec,
  actor: Actor | null,
) {
  return input.kind === 'app'
    ? createAuthorizationCodeClient(pool, { ...input, actor })
    : createMachineClient(pool, { ...input, actor })
}

export function clientMutations(withAdmin: WithAdmin) {
  return {
    createOauthClient(
      _$root: Step,
      fieldArgs: TypedFieldArgs<MutationCreateOauthClientArgs>,
    ) {
      return withAdmin(
        fieldArgs.getRaw('input'),
        async (_client, raw, { authPool, actor }) => {
          const input = validateOauthClientInput(raw)
          const created = await createClient(authPool, input, actor).catch(
            (error: unknown) => {
              throw asSafeError(error)
            },
          )
          if (!created.created) {
            throw new SafeError(
              'An OAuth client with this id already exists.',
              {
                code: ErrorCode.SlugConflict,
              },
            )
          }
          return created
        },
      )
    },
    updateOauthClient(
      _$root: Step,
      fieldArgs: TypedFieldArgs<MutationUpdateOauthClientArgs>,
    ) {
      return withAdmin(
        lambda(
          [fieldArgs.getRaw('clientId'), fieldArgs.getRaw('input')],
          ([clientId, input]) => ({ clientId, input }),
        ),
        async (_client, { clientId, input: raw }, { authPool, actor }) => {
          const input = validateOauthClientUpdate(raw)
          const updated = await updateOauthClient(
            authPool,
            clientId,
            input,
            actor,
          ).catch((error: unknown) => {
            throw asSafeError(error)
          })
          if (!updated) throw new SafeError('OAuth client not found.')
          return { clientId }
        },
      )
    },
    rotateClientSecret(
      _$root: Step,
      fieldArgs: TypedFieldArgs<MutationRotateClientSecretArgs>,
    ) {
      return withAdmin(
        fieldArgs.getRaw('clientId'),
        async (_client, clientId, { authPool, actor }) => {
          const rotation = await rotateClientSecret(authPool, clientId, actor)
          if (rotation.status !== 'rotated') {
            throw new SafeError(
              rotation.status === 'no_secret'
                ? 'This client has no secret to rotate.'
                : 'OAuth client not found.',
            )
          }
          return { clientId, clientSecret: rotation.clientSecret }
        },
      )
    },
  }
}
