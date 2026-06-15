import type { JobHelpers } from 'graphile-worker'

export async function fetchRecipientI18n(
  helpers: Pick<JobHelpers, 'query'>,
  userId: string,
) {
  const { rows } = await helpers.query<{
    locale: string | null
    timezone: string | null
  }>('select "locale", "timezone" from app_auth."user" where "id" = $1', [
    userId,
  ])
  const row = rows[0]
  return { locale: row?.locale ?? null, timeZone: row?.timezone ?? null }
}
