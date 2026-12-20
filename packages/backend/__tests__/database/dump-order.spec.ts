import { expect, test } from 'vitest'

import { withRootDb } from '../helpers/pg-session.js'

/**
 * `pg_dump` orders functions by their recorded dependencies, and Postgres
 * records none for the text body of a SQL function. A table whose column or
 * constraint runs such a function is then created before the functions it calls,
 * and the backup cannot be restored. A `begin atomic` body records them.
 */
test('SQL functions that tables run declare the functions they call', () =>
  withRootDb(async (client) => {
    const { rows } = await client.query<{ name: string; tracked: boolean }>(
      `with recursive needed as (
         select refobjid as oid
         from pg_depend
         where refclassid = 'pg_proc'::regclass
           and classid in ('pg_attrdef'::regclass, 'pg_constraint'::regclass)
         union
         select called.refobjid
         from needed
           join pg_depend as called
             on called.classid = 'pg_proc'::regclass
             and called.objid = needed.oid
             and called.refclassid = 'pg_proc'::regclass
       )
       select pg_proc.oid::regprocedure::text as name,
              prosqlbody is not null as tracked
       from needed
         join pg_proc using (oid)
         join pg_language on pg_language.oid = prolang
       where lanname = 'sql'
         and (prosqlbody is not null or prosrc ~ 'app_(private|public)\\.\\w+\\s*\\(')`,
    )

    expect(rows.map(({ name }) => name)).toContain(
      'app_private.search_vector(text)',
    )
    expect(rows.filter(({ tracked }) => !tracked)).toEqual([])
  }))
