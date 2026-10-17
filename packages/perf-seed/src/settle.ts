import { pool } from '@rblocks/backend/pg/pool'
import { drainJobs } from '@rblocks/backend/worker/run'

const RETENTION = [
  'pruneAuditLog',
  'pruneDocumentPublishHistory',
  'purgeDeletedAssets',
  'purgeDeletedCollectionItems',
  'reconcileVariantWindows',
] as const

/** Runs the nightly retention jobs once, leaving the state production reaches after two years. */
export async function settle() {
  await pool.query(
    `select graphile_worker.add_job(task, '{}'::json) from unnest($1::text[]) as task`,
    [RETENTION],
  )
  await drainJobs(pool, [...RETENTION, 'deleteAssetObjects'])
}

/** Vacuums and analyzes the app tables the seed churned through, as autovacuum would, so measurements see no dead tuples. */
export async function compact() {
  const { rows } = await pool.query<{ tables: string }>(
    `select string_agg(format('%I.%I', schemaname, tablename), ', ') as tables
     from pg_tables
     where schemaname in ('app_public', 'app_private', 'app_auth')`,
  )
  await pool.query(`vacuum (analyze) ${rows[0]!.tables}`)
}
