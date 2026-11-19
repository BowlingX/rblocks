import type { Task } from 'graphile-worker'

import { config } from '#config.js'

export const purgeExpiredOauthTokens: Task<'purgeExpiredOauthTokens'> = async (
  _payload,
  helpers,
) => {
  const retentionDays = config.OAUTH_TOKEN_RETENTION_DAYS

  // Access first: `refreshId` is `on delete set null`, so the reverse order
  // strips the link the provider revokes them by.
  const { rowCount: accessRows } = await helpers.query(
    `delete from app_auth."oauthAccessToken"
     where "expiresAt" < now() - make_interval(days => $1)`,
    [retentionDays],
  )

  // A revoked row is the reuse-detection record; replaying it tears down the
  // refresh family, so it must live to its own expiry, not its revocation.
  const { rowCount: refreshRows } = await helpers.query(
    `delete from app_auth."oauthRefreshToken"
     where "expiresAt" < now() - make_interval(days => $1)`,
    [retentionDays],
  )

  // The provider reads a rotation's stored response only within the reuse interval.
  await helpers.query(
    `update app_auth."oauthRefreshToken"
        set "rotationReplayResponse" = null
      where "rotationReplayResponse" is not null
        and "rotationReplayExpiresAt" < now()`,
  )

  if (accessRows || refreshRows) {
    helpers.logger.info(
      `purgeExpiredOauthTokens: purged ${accessRows ?? 0} access and ${refreshRows ?? 0} refresh token(s)`,
    )
  }
}
