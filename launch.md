# Launch plan: before the release candidate

The release candidate is the first release with committed migrations (#137), so later releases upgrade an install in place. Checked against `develop` at 8d62d025 on 2026-12-22. Nothing below is started.

The open issues that touch the schema (#57, #97, #107, #108, #112, #118, #133, #182, #378) are all additive and work as forward migrations, so the commit does not have to wait for them.

## 1. Make the baseline safe to commit

One pull request, verified with `pnpm test-db`.

- [ ] Remove the three `drop schema ... cascade` lines from `migrations/current/01-schema.sql`. An install built from `current` has no committed migration on record, so the first committed one would run in full and delete its content. The reset guard only covers `current`.
- [ ] End the baseline with a global `alter default privileges revoke execute on routines from public`, plus a default grant on `app_public` routines to the user role. The sweep in `90-private-execute.sql` runs once, so without this every function a later migration adds is callable by the anonymous role. It has to come after the extensions are created.
- [ ] Make four fixtures re-includable: `publish-triggers.sql` (7 `create trigger`), `tree-views.sql` (2 `create view`), `authentication.sql` and `audit-timeline.sql` (1 `create type` each). After the commit, changing one function re-runs its whole file.
- [ ] Revoke the write grants the request role does not use: insert, update and delete on the four tree tables, and on `document_variant` all but the five columns Hocuspocus writes (`data`, `current_content`, `current_metadata`, `content_hash`, `updated_at`).
- [ ] Add `set search_path` to the security definer functions that lack one (135 of 232 when counted).

## 2. Decisions

- [ ] Existing installs (demo, deployment test repo): reset them, or adopt the baseline by recording its hash. Adopting is only valid while their schema equals the baseline.
- [ ] Worker credentials: the worker runs inside the API process as the database owner. Keep that for the release candidate, or add a worker role together with #130.
- [ ] Which open blockers gate the release candidate: #47, #48 and #50 are not started; #44, #46 and #49 are partly done (epic #41).
- [ ] Subtree permissions (#57) come after the release candidate. They need a new grants table and replaced policies, and no change to existing tables.

## 3. Commit and switch to forward migrations

A second pull request that ends with the commit. Nothing else changes `migrations/` in between.

- [ ] Run `graphile-migrate commit`. Includes are inlined, and `migrations/current` is empty from then on in every release, enforced in CI.
- [ ] Stop applying `current` outside development: `provision`, the workflows `docker.yml` and `mcp-conformance.yml`, and the README of the `next` create template still run `migrate --current`.
- [ ] Add the upgrade test from #137: provision the previous release, seed it, migrate with the new image.
- [ ] Add the CI check for better-auth schema drift (#141).
- [ ] Replace the "Until rblocks ships committed migrations" notes with the upgrade path: `self-hosting/deployment.mdx` and the READMEs of the `next`, `docker`, `vps` and `railway` templates (#143).
- [ ] Add the migration rules to `CONTRIBUTING.md`: a new enum value gets its own migration before it is used, a changed fixture is re-included, a new function gets explicit grants.

## 4. Tracker

- [ ] Close #134 by hand: the replay of all cache changes reached `develop` with PR #399, which does not reference it.
- [ ] Narrow the issue texts that are partly done: #44, #46, #49, #77, #98, #118, #138, #140, #143, #146, #245, #246.
- [ ] Close #137 and check epic #136 once section 3 is merged.
