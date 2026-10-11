import type { PoolClient } from 'pg'

import {
  buildContentIndexSpec,
  type ContentIndexSources,
} from '@rblocks/core/cms/index-spec'

/** Syncs the index spec of `sources` the way an app does, adding `schema_sync` to the session. */
export async function syncIndexSpec(
  client: PoolClient,
  sources: ContentIndexSources,
) {
  await client.query(
    `select set_config('jwt.claims.permissions', concat_ws(' ', current_setting('jwt.claims.permissions', true), 'schema_sync'), true)`,
  )
  const { rows } = await client.query<{ changed: number }>(
    `select app_private.sync_index_spec($1::jsonb) as changed`,
    [JSON.stringify(buildContentIndexSpec(sources))],
  )
  return rows[0]!.changed
}
