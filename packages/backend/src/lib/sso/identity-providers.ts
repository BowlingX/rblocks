import type { OIDCConfig } from '@better-auth/sso'
import type { Pool, PoolClient } from 'pg'

import { randomUUID } from 'node:crypto'

import type { RoleMapping } from './config.js'
import type { IdentityProviderSpec } from './schema.js'

import { type Actor, withActor } from '../pg-actor.js'
import { buildOidcConfig, clientOidcSettings } from './oidc-config.js'

type OidcConfig = Record<string, unknown>

/** The stored row, whose `cfg` still holds the client secret. */
export interface ProviderRow {
  id: string
  providerId: string
  displayName: string
  issuer: string
  enabled: boolean
  allowedDomains: string[] | null
  roleMapping: RoleMapping | null
  cfg: OidcConfig | null
}

export interface IdentityProvider extends Omit<
  IdentityProviderSpec,
  'clientSecret'
> {
  hasClientSecret: boolean
}

const ON_CONFLICT_REPLACE = `do update set
       "displayName" = excluded."displayName",
       issuer = excluded.issuer,
       domain = excluded.domain,
       "oidcConfig" = excluded."oidcConfig",
       "allowedDomains" = excluded."allowedDomains",
       "roleMapping" = excluded."roleMapping",
       enabled = excluded.enabled,
       "updatedAt" = now()`

const PROVIDER_COLUMNS = `id, "providerId", "displayName", issuer, enabled,
    "allowedDomains", "roleMapping", "oidcConfig"::jsonb as cfg`

/** Everything but the client secret, which is never handed back out. */
export function toProvider(row: ProviderRow): IdentityProvider {
  const cfg = row.cfg ?? {}
  return {
    providerId: row.providerId,
    displayName: row.displayName,
    issuer: row.issuer,
    clientId: String(cfg['clientId'] ?? ''),
    hasClientSecret: cfg['clientSecret'] != null,
    discoveryEndpoint: (cfg['discoveryEndpoint'] as string | undefined) ?? null,
    scopes: (cfg['scopes'] as string[] | undefined) ?? [],
    pkce: (cfg['pkce'] as boolean | undefined) ?? true,
    allowedDomains: row.allowedDomains ?? [],
    roleMapping: row.roleMapping,
    enabled: row.enabled,
  }
}

export async function listIdentityProviders(
  pool: Pool,
): Promise<IdentityProvider[]> {
  const { rows } = await pool.query<ProviderRow>(
    `select ${PROVIDER_COLUMNS} from app_auth."ssoProvider"
     order by "displayName", "providerId"`,
  )
  return rows.map((row) => toProvider(row))
}

export async function readProviderRow(pool: Pool, providerId: string) {
  const { rows } = await pool.query<ProviderRow>(
    `select ${PROVIDER_COLUMNS} from app_auth."ssoProvider" where "providerId" = $1`,
    [providerId],
  )
  return rows[0] ?? null
}

function keepsDiscovery(
  input: IdentityProviderSpec,
  stored: OidcConfig | null,
) {
  return (
    stored?.['issuer'] === input.issuer &&
    (input.discoveryEndpoint ?? null) === (stored['discoveryEndpoint'] ?? null)
  )
}

/** An unchanged issuer keeps its discovered endpoints, an omitted secret the stored one. */
async function providerConfig(
  input: IdentityProviderSpec,
  stored: OidcConfig | null,
  discovered: OIDCConfig | null,
) {
  const config = keepsDiscovery(input, stored)
    ? { ...stored, ...clientOidcSettings(input) }
    : (discovered ?? (await buildOidcConfig(input)))
  const clientSecret = input.clientSecret ?? stored?.['clientSecret']
  return JSON.stringify(clientSecret ? { ...config, clientSecret } : config)
}

async function lockedProviderConfig(
  client: PoolClient,
  input: IdentityProviderSpec,
  discovered: OIDCConfig | null,
) {
  const { rows } = await client.query<Pick<ProviderRow, 'cfg'>>(
    `select "oidcConfig"::jsonb as cfg from app_auth."ssoProvider" where "providerId" = $1 for no key update`,
    [input.providerId],
  )
  return providerConfig(input, rows[0]?.cfg ?? null, discovered)
}

/**
 * The one write path for providers: the editor, the CLI and the fixtures. `actor` is
 * whom the audit trigger records; null for the ops CLI, which has no account.
 */
export async function upsertIdentityProvider(
  pool: Pool,
  input: IdentityProviderSpec,
  stored: ProviderRow | null,
  {
    replace = true,
    actor = null,
  }: { replace?: boolean; actor?: Actor | null } = {},
) {
  const discovered = keepsDiscovery(input, stored?.cfg ?? null)
    ? null
    : await buildOidcConfig(input)
  const domains = input.allowedDomains ?? []
  const values = [
    input.providerId,
    input.displayName,
    input.issuer,
    domains[0] ?? URL.parse(input.issuer)?.hostname ?? input.providerId,
    domains,
    input.roleMapping ? JSON.stringify(input.roleMapping) : null,
    input.enabled ?? true,
    randomUUID(),
    actor?.userId ?? null,
  ]
  const { rows } = await withActor(pool, actor, async (client) =>
    client.query<ProviderRow & { created: boolean }>(
      `insert into app_auth."ssoProvider"
         (id, "providerId", "displayName", issuer, domain, "oidcConfig", "allowedDomains", "roleMapping", enabled, "createdBy")
       values ($8, $1, $2, $3, $4, $10, to_jsonb($5::text[]), $6, $7, $9)
       on conflict ("providerId") ${replace ? ON_CONFLICT_REPLACE : 'do nothing'}
       returning (xmax = 0) as created, ${PROVIDER_COLUMNS}`,
      [...values, await lockedProviderConfig(client, input, discovered)],
    ),
  )
  const row = rows[0]
  // Null only when the id is taken and `replace` refused to overwrite it.
  return {
    id: row?.id,
    provider: row ? toProvider(row) : null,
    created: row?.created ?? false,
  }
}

/** False when no provider carries the id. The lockout guard refuses the last way an admin could sign in. */
export async function setIdentityProviderEnabled(
  pool: Pool,
  providerId: string,
  enabled: boolean,
) {
  const { rowCount } = await pool.query(
    `update app_auth."ssoProvider" set enabled = $2, "updatedAt" = now() where "providerId" = $1`,
    [providerId, enabled],
  )
  return rowCount === 1
}
