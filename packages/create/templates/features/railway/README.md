## Deploy on Railway

`.railway/railway.ts` describes the production stack on [Railway](https://railway.com) as code: PostgreSQL, a storage bucket, imgproxy on `{{MEDIA_DOMAIN}}`, the rblocks backend on `{{CMS_DOMAIN}}` and this app on `{{SITE_DOMAIN}}`, built from `deploy/site/Dockerfile`. With `MAIL_PROVIDER = 'resend'` it adds a `mail` service that relays the backend's mail through [Resend](https://resend.com). The app reaches the backend, and the backend reaches imgproxy, over Railway's private network; browsers use the public domains.

You need:

- The [Railway CLI](https://docs.railway.com/cli) 5.63.0 or newer, signed in with `railway login`, and a paid Railway plan.
- The Railway GitHub app with access to this repository; Railway builds the app and the mail gateway from it, so this project must be the repository root.
- DNS for `{{SITE_DOMAIN}}`, `{{CMS_DOMAIN}}` and `{{MEDIA_DOMAIN}}`. The site and the backend must share a domain, because the editor's session cookie does not cross sites.
- While the rblocks packages and the backend image are private: `NPM_TOKEN` (reads `@rblocks/*`) and `GHCR_USERNAME`/`GHCR_TOKEN` (a GitHub token with `read:packages`) in `.env.railway`.

Then:

1. Push this repository to GitHub, for example with `gh repo create --private --source . --push`.
2. Run `railway init`, or `railway link` to use an existing project.
3. Run `{{PM_RUN}} railway:plan` to review the changes and `{{PM_RUN}} railway:apply` to create the stack.
4. Run `{{PM_RUN}} railway:domains`. Railway's configuration cannot register custom domains, so this adds them to their services, prints the DNS records to create, and applies again to turn on the CDN for `{{MEDIA_DOMAIN}}`. Run it again to see the records and their status.

Before every backend deploy, Railway runs `rblocks provision`: it creates the database roles, applies the migrations, creates the admin `PROVISION_ADMIN_EMAIL` with the password in `.env.railway`, provisions the app's OAuth clients and lets `{{SITE_DOMAIN}}` upload to the bucket. Sign in at https://{{SITE_DOMAIN}}/rblocks/editor. Check `PROVISION_ADMIN_EMAIL` in `.env.railway` before the first apply.

`.env.railway` seeds the secrets of the first apply and never goes into git; keep a copy somewhere safe. Afterwards Railway holds the values: an apply from a fresh clone keeps them, and you rotate them in the Railway dashboard. While the file is there, every plan lists its secrets as updates; the apply still keeps the values Railway has.

Change the stack in `.railway/railway.ts` and apply it; an apply undoes changes made in the dashboard. Add your own services there too. Never rename a resource: Railway replaces it, and a new `postgres` is an empty database.

### Scaling

Each service runs one replica. To run more, set `BACKEND_REPLICAS` or `APP_REPLICAS` in `.railway/railway.ts` and run `{{PM_RUN}} railway:apply`. Railway spreads requests over the replicas at random, so as soon as either count is above 1, the apply adds a `valkey` service on the private network. Backend replicas share collaboration rooms and auth rate limits through it, and app replicas share the MCP endpoint's used DPoP proofs, preview nonces and screenshots; a service with one replica keeps its state in memory. Valkey keeps nothing on disk; after a restart, editors reconnect and rebuild their rooms. Setting both counts back to 1 removes it.

### Mail

- `resend`: create an API key and verify the sending domain in Resend, then set `RESEND_API_KEY` on the `mail` service (or in `.env.railway` before the first apply). Mail goes out as `no-reply@` the domain in `MAIL_DOMAIN` in `.railway/railway.ts`, or the domain the site and the backend share when it is empty.
- `smtp`: set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER` and `SMTP_PASSWORD` on the backend. Railway allows outgoing SMTP on the Pro plan only.
- `none`: no invitation or password reset mails; the provisioned admin still signs in.

### Caching and traces

Once `{{MEDIA_DOMAIN}}` is registered, Railway's CDN caches imgproxy's responses at the edge. A removed image stays cached until it expires, unless you purge the imgproxy service's CDN cache in the dashboard. The app and the backend send traces to Railway's tracing; the backend's spans continue the app's over the private network.

### Upgrading

Bump `@rblocks/core` and `@rblocks/next` in `package.json` and `BACKEND_IMAGE` in `.railway/railway.ts` to the same release. Run `{{PM}} install` to update the lockfile, then `{{PM_RUN}} railway:apply`, and push.

Until rblocks ships committed migrations, a release that changes the current migration stops at the pre-deploy with "The current migration changed since it was applied", and the running version keeps serving. Running it anyway deletes all content, users and OAuth clients: back up the database, set `PROVISION_ALLOW_SCHEMA_RESET=true` on the backend for one deploy, and remove it afterwards.
