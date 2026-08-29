import type { Task } from 'graphile-worker'

import { config } from '../../config.js'
import { PROVISIONED_METADATA } from '../../lib/oauth-clients/create-client.js'

export const purgeStaleOauthClients: Task<'purgeStaleOauthClients'> = async (
  _payload,
  helpers,
) => {
  // Registration is open and anonymous, and MCP clients register a fresh
  // client id per connection, so rows that never reached consent accrue even
  // with honest use. A consent spares a client outright; a token only while it
  // is still live, since 1.7 revokes by update and leaves the row behind.
  const { rowCount } = await helpers.query(
    `delete from app_auth."oauthClient" oc
     where oc."userId" is null
       and not coalesce(oc."metadata" @> $2::jsonb, false)
       and oc."createdAt" < now() - make_interval(days => $1)
       and not exists (select 1 from app_auth."oauthConsent" c
                       where c."clientId" = oc."clientId")
       and not exists (select 1 from app_auth."oauthRefreshToken" r
                       where r."clientId" = oc."clientId"
                         and r.revoked is null
                         and r."expiresAt" > now())
       and not exists (select 1 from app_auth."oauthAccessToken" a
                       where a."clientId" = oc."clientId"
                         and a."expiresAt" > now())`,
    [config.OAUTH_CLIENT_RETENTION_DAYS, JSON.stringify(PROVISIONED_METADATA)],
  )

  if (rowCount) {
    helpers.logger.info(
      `purgeStaleOauthClients: purged ${rowCount} abandoned client registration(s)`,
    )
  }
}
