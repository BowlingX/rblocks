import { ErrorCode } from '@rblocks/core/errors'
import { lambda, SafeError, type Step } from 'postgraphile/grafast'

import type {
  MutationCreateIdentityProviderArgs,
  MutationUpdateIdentityProviderArgs,
} from '#gql-types.js'
import type { IdentityProviderSpec } from '#lib/sso/schema.js'
import type { TypedFieldArgs } from '#pg/types.js'

import {
  type ProviderRow,
  readProviderRow,
  upsertIdentityProvider,
} from '#lib/sso/identity-providers.js'

import type { AdminServices, WithAdmin } from './context.js'

import { validateIdentityProviderInput } from './validation.js'

async function saveProvider(
  { authPool, actorUserId }: AdminServices,
  input: IdentityProviderSpec,
  stored: ProviderRow | null,
) {
  const { id } = await upsertIdentityProvider(authPool, input, stored, {
    replace: stored !== null,
    actorUserId,
  })
  if (!id) {
    throw new SafeError('An identity provider with this id already exists.', {
      code: ErrorCode.SlugConflict,
    })
  }
  return { id }
}

export function providerMutations(withAdmin: WithAdmin) {
  return {
    createIdentityProvider(
      _$root: Step,
      fieldArgs: TypedFieldArgs<MutationCreateIdentityProviderArgs>,
    ) {
      return withAdmin(fieldArgs.getRaw('input'), (_client, raw, services) =>
        saveProvider(services, validateIdentityProviderInput(raw), null),
      )
    },
    updateIdentityProvider(
      _$root: Step,
      fieldArgs: TypedFieldArgs<MutationUpdateIdentityProviderArgs>,
    ) {
      return withAdmin(
        lambda(
          [fieldArgs.getRaw('id'), fieldArgs.getRaw('input')],
          ([id, input]) => ({ id, input }),
        ),
        async (_client, { id, input }, services) => {
          const spec = validateIdentityProviderInput(input)
          const stored = await readProviderRow(
            services.authPool,
            spec.providerId,
          )
          if (stored?.id !== id) {
            throw new SafeError('Identity provider not found')
          }
          return saveProvider(services, spec, stored)
        },
      )
    },
  }
}
