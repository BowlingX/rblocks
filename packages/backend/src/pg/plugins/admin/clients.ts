import { ErrorCode } from '@rblocks/core/errors'
import { SafeError, type Step } from 'postgraphile/grafast'

import type {
  MutationCreateMachineClientArgs,
  MutationRotateClientSecretArgs,
} from '#gql-types.js'

import { createClientCredentialsClient } from '#lib/oauth-clients/create-client.js'
import { rotateClientSecret } from '#lib/oauth-clients/rotate-secret.js'

import type { TypedFieldArgs } from '../../types.js'
import type { WithAdmin } from './context.js'

import { audit } from './context.js'
import { validateMachineClientInput } from './validation.js'

export function clientMutations(withAdmin: WithAdmin) {
  return {
    createMachineClient(
      _$root: Step,
      fieldArgs: TypedFieldArgs<MutationCreateMachineClientArgs>,
    ) {
      return withAdmin(
        fieldArgs.getRaw('input'),
        async (client, raw, { authPool }) => {
          const input = validateMachineClientInput(raw)
          const created = await createClientCredentialsClient(authPool, {
            clientId: input.clientId ?? undefined,
            name: input.name ?? undefined,
            scopes: input.scopes ?? undefined,
          }).catch((error: unknown) => {
            throw error instanceof Error ? new SafeError(error.message) : error
          })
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
          })
          return created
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
