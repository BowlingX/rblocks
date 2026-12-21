import { expect, test } from 'vitest'

import { withRootDb } from '../helpers/pg-session.js'

test('SQL functions that tables run use begin atomic, so pg_dump creates the functions they call first', () =>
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
