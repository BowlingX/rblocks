import { pool } from '@rblocks/backend/pg/pool'

const CHECKS_SQL = `
select
  (select count(*) from app_public.publish where status = 'draft') = 1 as one_draft,
  not exists (select 1 from app_public.publish where status not in ('draft', 'applied')) as rest_applied,
  not exists (select 1 from app_public.document_variant where current_content is null) as all_synced,
  (select count(distinct kind) from app_public.content_ref) = 4 as every_ref_kind,
  (select max(created_at) from app_public.audit_log) < date_trunc('day', now(), 'UTC') as audit_backdated,
  (select max(updated_at) from app_public.document_variant) < date_trunc('day', now(), 'UTC') as content_backdated,
  (select min(created_at)::date from app_public.audit_log)::text as audit_from,
  (select count(distinct date_trunc('month', applied_at)) from app_public.publish)::int as publish_months,
  (select count(distinct date_trunc('month', published_at)) from app_public.collection_item)::int as item_months,
  (select count(*) from app_private.deleted_node_sources(null))::int as trashed_nodes,
  exists (select 1 from app_public.collection_item_history) as item_versions,
  exists (select 1 from app_public.audit_publish_change) as publish_changes,
  exists (select 1 from app_public.audit_log where entity_type = 'collection_item') as item_audits,
  not exists (select 1 from graphile_worker.jobs
    where task_identifier not in ('flipVariantWindow', 'sendEmail')) as only_scheduled_jobs
`

/** Row counts per table and the invariants a finished seed must hold; throws when one fails. */
export async function report() {
  const { rows } = await pool.query<{ table: string; rows: number }>(
    `select schemaname || '.' || relname as table, n_live_tup::int as rows
     from pg_stat_user_tables
     where schemaname in ('app_public', 'app_private', 'app_auth')
     order by schemaname, relname`,
  )
  console.table(rows.filter((row) => row.rows > 0))
  console.log(
    `Empty: ${rows
      .filter((row) => row.rows === 0)
      .map((row) => row.table)
      .join(', ')}`,
  )
  const { rows: checks } = await pool.query<Record<string, unknown>>(CHECKS_SQL)
  console.table(checks)
  const failed = Object.entries(checks[0]!).filter(
    ([, value]) => value === false,
  )
  if (failed.length > 0) {
    throw new Error(
      `Seed invariants failed: ${failed.map(([name]) => name).join(', ')}`,
    )
  }
}
