import type { Pool } from 'pg'

interface OauthClientListing {
  clientId: string
  name: string | null
  kind: 'machine' | 'app' | 'self_registered'
  enabled: boolean
  scopes: string[]
}

export async function listOauthClients(
  pool: Pool,
): Promise<OauthClientListing[]> {
  const { rows } = await pool.query<OauthClientListing>(
    `select "clientId" as "clientId", name,
            app_private.oauth_client_kind(metadata, "grantTypes")::text as kind,
            not coalesce(disabled, false) as enabled,
            coalesce(scopes, '[]'::jsonb) as scopes
       from app_auth."oauthClient"
      order by kind, name, "clientId"`,
  )
  return rows
}
