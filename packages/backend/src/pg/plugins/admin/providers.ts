import type { PgClient } from 'postgraphile/@dataplan/pg'

import { randomUUID } from 'node:crypto'
import { lambda, SafeError, type Step } from 'postgraphile/grafast'

import type {
  MutationCreateIdentityProviderArgs,
  MutationUpdateIdentityProviderArgs,
} from '#gql-types.js'

import { buildOidcConfig, clientOidcSettings } from '#lib/sso/oidc-config.js'

import type { TypedFieldArgs } from '../../types.js'
import type { WithAdmin } from './context.js'
import type { ValidIdentityProviderInput } from './validation.js'

import { validateIdentityProviderInput } from './validation.js'

interface StoredProvider {
  issuer: string
  discoveryEndpoint: string | null
}

async function upsertProvider(
  client: PgClient,
  id: string,
  input: ValidIdentityProviderInput,
  stored: StoredProvider | null,
) {
  const sameIssuer =
    stored?.issuer === input.issuer &&
    (input.discoveryEndpoint ?? null) === stored.discoveryEndpoint
  const oidcConfig = sameIssuer
    ? clientOidcSettings(input)
    : await buildOidcConfig(input)
  await client.query({
    text: 'select app_private.upsert_identity_provider($1, $2, $3, $4, $5::jsonb, $6::text[], $7::jsonb, $8)',
    values: [
      id,
      input.providerId,
      input.displayName,
      oidcConfig.issuer,
      JSON.stringify(oidcConfig),
      input.allowedDomains ?? null,
      input.roleMapping ? JSON.stringify(input.roleMapping) : null,
      input.enabled ?? true,
    ],
  })
  return { id }
}

async function requireProvider(client: PgClient, id: string) {
  const { rows } = await client.query<StoredProvider>({
    text: 'select issuer, discovery_endpoint as "discoveryEndpoint" from app_public.identity_provider where id = $1',
    values: [id],
  })
  const stored = rows[0]
  if (!stored) throw new SafeError('Identity provider not found')
  return stored
}

export function providerMutations(withAdmin: WithAdmin) {
  return {
    createIdentityProvider(
      _$root: Step,
      fieldArgs: TypedFieldArgs<MutationCreateIdentityProviderArgs>,
    ) {
      return withAdmin(fieldArgs.getRaw('input'), (client, raw) =>
        upsertProvider(
          client,
          randomUUID(),
          validateIdentityProviderInput(raw),
          null,
        ),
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
        async (client, { id, input }) =>
          upsertProvider(
            client,
            id,
            validateIdentityProviderInput(input),
            await requireProvider(client, id),
          ),
      )
    },
  }
}
