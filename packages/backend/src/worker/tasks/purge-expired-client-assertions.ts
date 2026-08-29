import type { Task } from 'graphile-worker'

export const purgeExpiredClientAssertions: Task<
  'purgeExpiredClientAssertions'
> = async (_payload, helpers) => {
  // Anyone may register a private_key_jwt client, and better-auth writes one
  // replay row per assertion without ever pruning them.
  const { rowCount } = await helpers.query(
    `delete from app_auth."oauthClientAssertion" where "expiresAt" < now()`,
  )

  if (rowCount) {
    helpers.logger.info(
      `purgeExpiredClientAssertions: purged ${rowCount} expired assertion(s)`,
    )
  }
}
