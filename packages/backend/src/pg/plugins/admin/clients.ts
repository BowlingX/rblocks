import { ErrorCode } from '@rblocks/core/errors'
import { lambda, SafeError, type Step } from 'postgraphile/grafast'

import type {
  MutationCreateOauthClientArgs,
  MutationRotateClientSecretArgs,
  MutationUpdateOauthClientArgs,
} from '#gql-types.js'

import {
  createAuthorizationCodeClient,
  createClientCredentialsClient,
} from '#lib/oauth-clients/create-client.js'
import { rotateClientSecret } from '#lib/oauth-clients/rotate-secret.js'
import { updateOauthClient } from '#lib/oauth-clients/update-client.js'

import type { TypedFieldArgs } from '../../types.js'
import type { WithAdmin } from './context.js'
import type { ValidOauthClientInput } from './validation.js'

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
  input: ValidOauthClientInput,
) {
  const common = {
    clientId: input.clientId ?? undefined,
    name: input.name ?? undefined,
    scopes: input.scopes ?? undefined,
  }
  if (input.kind === 'machine') {
    return createClientCredentialsClient(pool, common)
  }
  return createAuthorizationCodeClient(pool, {
    ...common,
    redirectUris: input.redirectUris,
    applicationType: input.applicationType ?? undefined,
    confidential: input.confidential ?? undefined,
    skipConsent: input.skipConsent ?? undefined,
  })
}

export function clientMutations(withAdmin: WithAdmin) {
  return {
    createOauthClient(
      _$root: Step,
      fieldArgs: TypedFieldArgs<MutationCreateOauthClientArgs>,
    ) {
      return withAdmin(
        fieldArgs.getRaw('input'),
        async (client, raw, { authPool }) => {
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
          await audit(client, 'OAUTH_CLIENT_CREATED', {
            clientId: created.clientId,
            detail: { kind: input.kind },
          })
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
          const updated = await updateOauthClient(authPool, clientId, {
            name: input.name ?? undefined,
            scopes: input.scopes ?? undefined,
            redirectUris: input.redirectUris ?? undefined,
            skipConsent: input.skipConsent ?? undefined,
          }).catch((error: unknown) => {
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
