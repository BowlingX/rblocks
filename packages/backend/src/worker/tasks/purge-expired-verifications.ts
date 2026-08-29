import type { Task } from 'graphile-worker'

export const purgeExpiredVerifications: Task<
  'purgeExpiredVerifications'
> = async (_payload, helpers) => {
  // better-auth sweeps these on every findVerificationValue; this catches what
  // abandoned ceremonies leave behind when nobody takes that path.
  const { rowCount } = await helpers.query(
    `delete from app_auth."verification" where "expiresAt" < now()`,
  )

  if (rowCount) {
    helpers.logger.info(
      `purgeExpiredVerifications: purged ${rowCount} expired verification(s)`,
    )
  }
}
