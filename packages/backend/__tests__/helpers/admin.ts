import type { PoolClient } from 'pg'

import { expect } from 'vitest'

import { becomeOwner, becomeUser } from './pg-session.js'

export const ADMIN_ID = 'admin-user-1'
const ADMIN_EMAIL = 'admin@test.com'

/** Acts as an admin who, like any real one, has a password account. */
export async function becomeAdmin(client: PoolClient, userId = ADMIN_ID) {
  const email = userId === ADMIN_ID ? ADMIN_EMAIL : `${userId}@test.com`
  await becomeOwner(client)
  await client.query(
    `insert into app_auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
     values ($1, 'Admin', $2, true, 'admin', now(), now())
     on conflict (id) do nothing`,
    [userId, email],
  )
  await client.query(
    `insert into app_auth."account" (id, "accountId", "providerId", "userId", "createdAt", "updatedAt")
     values ($1 || '-credential', $1, 'credential', $1, now(), now())
     on conflict (id) do nothing`,
    [userId],
  )
  await becomeUser(client, userId, email, 'Admin', 'admin')
}

async function asOwner<T>(
  client: PoolClient,
  body: () => Promise<T>,
  restore: () => Promise<void>,
) {
  await becomeOwner(client)
  const result = await body()
  await restore()
  return result
}

export interface SeedUserOptions {
  role?: string
  banned?: boolean
  banExpires?: string | null
  withPassword?: boolean
  providers?: string[]
  inviteExpiresAt?: string | null
}

export async function seedUser(
  client: PoolClient,
  id: string,
  options: SeedUserOptions = {},
) {
  await becomeOwner(client)
  await client.query(
    `insert into app_auth."user" (id, name, email, "emailVerified", role, banned, "banExpires", "createdAt", "updatedAt")
     values ($1, $1, $1 || '@test.com', true, $2, $3, $4, now(), now())`,
    [
      id,
      options.role ?? 'user',
      options.banned ?? false,
      options.banExpires ?? null,
    ],
  )
  const providers = [
    ...(options.withPassword ? ['credential'] : []),
    ...(options.providers ?? []),
  ]
  for (const providerId of providers) {
    await client.query(
      `insert into app_auth."account" (id, "accountId", "providerId", "userId", "createdAt", "updatedAt")
       values ($1, $2, $3, $4, now(), now())`,
      [`${id}-${providerId}`, `${id}@${providerId}`, providerId, id],
    )
  }
  if (options.inviteExpiresAt !== undefined) {
    await client.query(
      `insert into app_auth."verification" (id, identifier, value, "expiresAt", "createdAt", "updatedAt")
       values ($1, 'reset-password:' || $1, $2, $3, now(), now())`,
      [`invite-${id}`, id, options.inviteExpiresAt],
    )
  }
}

/** A provisioned client that signs users in through the authorization code flow by default. */
export async function seedOauthClient(
  client: PoolClient,
  clientId: string,
  grantTypes: string[] = ['authorization_code'],
) {
  await becomeOwner(client)
  await client.query(
    `insert into app_auth."oauthClient"
       (id, "clientId", name, "redirectUris", "grantTypes", scopes, metadata, "createdAt", "updatedAt")
     values ($1, $1, $1, '[]'::jsonb, $2::jsonb, '[]'::jsonb, '{"provisioned": true}'::jsonb, now(), now())`,
    [clientId, JSON.stringify(grantTypes)],
  )
}

export async function seedSession(client: PoolClient, userId: string) {
  await becomeOwner(client)
  await client.query(
    `insert into app_auth."session" (id, token, "userId", "expiresAt", "createdAt", "updatedAt")
     values ($1, $1, $2, now() + interval '1 day', now(), now())`,
    [`session-${userId}-${Math.random().toString(36).slice(2)}`, userId],
  )
}

export async function seedPasskey(client: PoolClient, userId: string) {
  await becomeOwner(client)
  await client.query(
    `insert into app_auth."passkey" (id, "publicKey", "userId", "credentialID", counter, "deviceType", "backedUp", "createdAt")
     values ($1 || '-passkey', 'pk', $1, $1 || '-cred', 0, 'singleDevice', false, now())
     on conflict (id) do nothing`,
    [userId],
  )
}

export async function seedProvider(
  client: PoolClient,
  providerId: string,
  options: {
    enabled?: boolean
    secret?: string
    allowedDomains?: string[]
  } = {},
) {
  await becomeOwner(client)
  await client.query(
    `insert into app_auth."ssoProvider" (id, issuer, "oidcConfig", "providerId", domain, "displayName", enabled, "allowedDomains")
     values ($1, $2, $3, $1, 'idp.example.com', $4, $5, $6)`,
    [
      providerId,
      `https://${providerId}.example.com`,
      JSON.stringify({
        issuer: `https://${providerId}.example.com`,
        clientId: `${providerId}-client`,
        clientSecret: options.secret ?? 'top-secret',
        pkce: true,
        scopes: ['openid', 'email'],
        discoveryEndpoint: `https://${providerId}.example.com/.well-known/openid-configuration`,
      }),
      providerId.toUpperCase(),
      options.enabled ?? true,
      JSON.stringify(options.allowedDomains ?? []),
    ],
  )
}

export async function readAdminAudit<T extends Record<string, unknown>>(
  client: PoolClient,
  restore: () => Promise<void>,
) {
  return asOwner(
    client,
    async () => {
      const { rows } = await client.query<T>(
        `select al.action, d.target_user_id, d.target_client_id, d.target_provider_id, d.detail, al.user_id
         from app_public.audit_log al
         join app_public.audit_admin_detail d on d.audit_id = al.id
         order by al.created_at, al.id`,
      )
      return rows
    },
    restore,
  )
}

/** Asserts a SQLSTATE and rolls back to a savepoint so the transaction stays usable. */
export async function expectPgError(
  client: PoolClient,
  sql: string,
  params: unknown[],
  code: string,
  detail?: string,
) {
  await client.query('savepoint expected_error')
  await expect(client.query(sql, params)).rejects.toMatchObject(
    detail === undefined ? { code } : { code, detail },
  )
  await client.query('rollback to savepoint expected_error')
}
