import { RedirectUriError } from '@rblocks/core/auth-actions'
import { ErrorCode } from '@rblocks/core/errors'
import { lambda, SafeError, type Step } from 'postgraphile/grafast'

import type {
  MutationCreateOauthClientArgs,
  MutationRotateClientSecretArgs,
  MutationUpdateOauthClientArgs,
} from '#gql-types.js'
import type { OauthClientSpec } from '#lib/oauth-clients/schema.js'
import type { TypedFieldArgs } from '#pg/types.js'

import {
  createAuthorizationCodeClient,
  createClientCredentialsClient,
} from '#lib/oauth-clients/create-client.js'
import { rotateClientSecret } from '#lib/oauth-clients/rotate-secret.js'
import { updateOauthClient } from '#lib/oauth-clients/update-client.js'
import { ScopeError } from '#lib/oauth-scopes.js'

import type { WithAdmin } from './context.js'

import { audit } from './context.js'
import {
  validateOauthClientInput,
  validateOauthClientUpdate,
} from './validation.js'

/** Only the validation failures are safe to surface; anything else would leak driver internals. */
function asSafeError(error: unknown) {
  return error instanceof ScopeError || error instanceof RedirectUriError
    ? new SafeError(error.message)
    : error
}

function createClient(
  pool: Parameters<typeof createClientCredentialsClient>[0],
  input: OauthClientSpec,
  actorUserId: string | null,
) {
  return input.kind === 'machine'
    ? createClientCredentialsClient(pool, { ...input, actorUserId })
    : createAuthorizationCodeClient(pool, { ...input, actorUserId })
}

export function clientMutations(withAdmin: WithAdmin) {
  return {
    createOauthClient(
      _$root: Step,
      fieldArgs: TypedFieldArgs<MutationCreateOauthClientArgs>,
    ) {
      return withAdmin(
        fieldArgs.getRaw('input'),
        async (_client, raw, { authPool, actorUserId }) => {
          const input = validateOauthClientInput(raw)
          const created = await createClient(
            authPool,
            input,
            actorUserId,
          ).catch((error: unknown) => {
            throw asSafeError(error)
          })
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
        async (_client, clientId, { authPool, actorUserId }) => {
          const rotation = await rotateClientSecret(
            authPool,
            clientId,
            actorUserId,
          )
          if (rotation.status !== 'rotated') {
            throw new SafeError(
              rotation.status === 'public'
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
