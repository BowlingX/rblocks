# Contributing

reactive blocks is developed by a single maintainer and is moving quickly — **pull requests are not accepted at this time**.

**Issues are very welcome**: bug reports, feature requests, and general feedback. For bugs, please include reproduction steps and the affected component (editor, backend, MCP server, host app). The maintainer decides what gets picked up.

For security issues, please follow the [security policy](SECURITY.md) instead of opening a public issue.

If this policy changes, contribution terms — including how contributions are licensed — will be documented here first.

## Changing the database schema

The backend uses [graphile-migrate](https://github.com/graphile/migrate). In `packages/backend/migrations`, `committed/` holds the migrations that installations already ran. Never change one after its release; write a new one instead.

1. Write the SQL in `current/1-current.sql`. `pnpm --filter @rblocks/backend migrate:watch` runs it on every save, so it must work when it runs again: use `create or replace`, `if not exists` or a matching `drop ... if exists`.
2. Change functions in `fixtures/functions/`, then include every changed file in the migration with `--!include functions/<file>.sql`. Without that line, the change reaches no database.
3. Run `pnpm test-db`.
4. Commit it with `pnpm --filter @rblocks/backend migrate commit --message <name>`. This writes `committed/<number>-<name>.sql` and empties `current/`. Deployments run committed migrations only, so CI fails while `current/` still contains SQL.

Keep in mind:

- The schemas hold content now. Change tables with `alter table`, and fill new required columns for existing rows.
- A new enum value needs a migration of its own. Postgres cannot use the value before that migration is done.
- Grant execute explicitly on new functions in `app_private` and on those of a new extension. New functions in `app_public` are callable by `DB_ROLE_USER` by default, and by no other role.
