import type { Task } from 'graphile-worker'

import { config } from '../../config.js'

export const purgeExpiredSessions: Task<'purgeExpiredSessions'> = async (
  _payload,
  helpers,
) => {
  // A bound token has to go first: the provider enforces the session only while
  // the token carries `sessionId`, and the foreign key nulls it.
  const { rowCount } = await helpers.query(
    `delete from app_auth."session" s
     where s."expiresAt" < now() - make_interval(days => $1)
       and not exists (select 1 from app_auth."oauthAccessToken" a
                       where a."sessionId" = s."id")
       and not exists (select 1 from app_auth."oauthRefreshToken" r
                       where r."sessionId" = s."id")`,
    [config.SESSION_RETENTION_DAYS],
  )

  if (rowCount) {
    helpers.logger.info(
      `purgeExpiredSessions: purged ${rowCount} expired session(s)`,
    )
  }
}
