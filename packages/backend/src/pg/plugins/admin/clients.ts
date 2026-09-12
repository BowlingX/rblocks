import { ErrorCode } from '@rblocks/core/errors'
import { lambda, SafeError, type Step } from 'postgraphile/grafast'

import type {
  MutationCreateOauthClientArgs,
  MutationRotateClientSecretArgs,
  MutationUpdateOauthClientArgs,
} from '#gql-types.js'
import type { OauthClientSpec } from '#lib/oauth-clients/schema.js'

import {
  createAuthorizationCodeClient,
  createClientCredentialsClient,
} from '#lib/oauth-clients/create-client.js'
import { rotateClientSecret } from '#lib/oauth-clients/rotate-secret.js'
import { updateOauthClient } from '#lib/oauth-clients/update-client.js'

import type { TypedFieldArgs } from '../../types.js'
import type { WithAdmin } from './context.js'

import { audit } from './context.js'
import {
  validateOauthClientInput,
  validateOauthClientUpdate,
} from './validation.js'

/** Creation refuses unknown scopes and malformed redirect URIs with a plain `Error`. */
function asSafeError(error: unknown) {
  return error instanceof Error ? new SafeError(error.message) : error
}

function createClient(
  pool: Parameters<typeof createClientCredentialsClient>[0],
  input: OauthClientSpec,
) {
  return input.kind === 'machine'
    ? createClientCredentialsClient(pool, input)
    : createAuthorizationCodeClient(pool, input)
}

export function clientMutations(withAdmin: WithAdmin) {
  return {
    createOauthClient(
      _$root: Step,
      fieldArgs: TypedFieldArgs<MutationCreateOauthClientArgs>,
    ) {
      return withAdmin(
        fieldArgs.getRaw('input'),
        async (_client, raw, { authPool }) => {
          const input = validateOauthClientInput(raw)
          const created = await createClient(authPool, input).catch(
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
        async (client, { clientId, input: raw }, { authPool }) => {
          const input = validateOauthClientUpdate(raw)
          const updated = await updateOauthClient(
            authPool,
            clientId,
            input,
          ).catch((error: unknown) => {
            throw asSafeError(error)
          })
          if (!updated) throw new SafeError('OAuth client not found.')
          await audit(client, 'OAUTH_CLIENT_UPDATED', { clientId })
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
        async (client, clientId, { authPool }) => {
          const clientSecret = await rotateClientSecret(authPool, clientId)
          if (!clientSecret) {
            throw new SafeError('This client has no secret to rotate.')
          }
          await audit(client, 'OAUTH_CLIENT_SECRET_ROTATED', { clientId })
          return { clientId, clientSecret }
        },
      )
    },
  }
}
