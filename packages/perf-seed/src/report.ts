import { pool } from '@rblocks/backend/pg/pool'

const CHECKS_SQL = `
select
  (select count(*) from app_public.publish where status = 'draft') = 1 as one_draft,
  not exists (select 1 from app_public.publish where status not in ('draft', 'applied')) as rest_applied,
  not exists (select 1 from app_public.document_variant where current_content is null) as all_synced,
  (select count(distinct kind) from app_public.content_ref) = 4 as every_ref_kind,
  (select max(created_at) from app_public.audit_log) <= now() as no_future_audit,
  (select max(updated_at) from app_public.document_variant) <= now() as no_future_content,
  (select min(created_at)::date from app_public.audit_log)::text as audit_from,
  (select count(distinct date_trunc('month', applied_at)) from app_public.publish)::int as publish_months,
  (select count(distinct date_trunc('month', published_at)) from app_public.collection_item)::int as item_months,
  (select count(*) from app_private.deleted_node_sources(null))::int as trashed_nodes,
  (select count(*) from graphile_worker.jobs
   where task_identifier not in ('flipVariantWindow', 'sendEmail'))::int as other_jobs
`

/** Row counts per table and the invariants a finished seed must hold. */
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
  const { rows: checks } = await pool.query(CHECKS_SQL)
  console.table(checks)
}
