import { expect, test } from 'vitest'

import { withRootDb } from '../helpers/pg-session.js'

interface PolicyRow {
  table_name: string
  policy_name: string
  clause: string
  expression: string
}

/**
 * `has_permission` / `can_read_content` inline to a GUC parse plus an enum_range
 * scan. Called bare in a policy they run once per row of every scan; wrapped in a
 * scalar subquery they become a one-time InitPlan. Postgres renders the wrapped
 * form as `(SELECT ...)`, so the shape is checkable — and the unwrapped form is
 * invisible in tests otherwise, since only the plan changes.
 */
test('every RLS policy calls its permission check inside a scalar subquery', () =>
  withRootDb(async (client) => {
    const { rows } = await client.query<PolicyRow>(
      `select tablename as table_name, policyname as policy_name,
              clause.name as clause, clause.expression
       from pg_policies,
         lateral (values ('using', qual), ('with check', with_check)) as clause(name, expression)
       where schemaname in ('app_public', 'app_private')
         and clause.expression is not null
         and clause.expression ~ '(has_permission|can_read_content)'`,
    )

    expect(rows.length).toBeGreaterThan(0)

    const unwrapped = rows
      .filter(
        (row) =>
          !/\(\s*SELECT[\s\S]*?(has_permission|can_read_content)/iu.test(
            row.expression,
          ),
      )
      .map((row) => `${row.table_name}.${row.policy_name} (${row.clause})`)

    expect(unwrapped).toEqual([])
  }))
