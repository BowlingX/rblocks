# {{APP_NAME}}

A [rblocks](https://github.com/BowlingX/rblocks) site: a Next.js app that renders published pages and hosts the editor at `/rblocks/editor`, plus a Docker Compose stack with the rblocks backend (http://localhost:{{BACKEND_PORT}}), PostgreSQL, RustFS, imgproxy, Jaeger (http://localhost:{{JAEGER_PORT}}) and Mailcrab (http://localhost:{{MAIL_PORT}}, catches outgoing mail).

Open the app at `http://localhost:3000`, not `127.0.0.1`: the backend and the S3 store only trust that exact origin.

The stack's host ports were picked when the project was created. They live in `.env` as `RBLOCKS_BACKEND_PORT`, `RBLOCKS_S3_PORT`, `RBLOCKS_IMGPROXY_PORT` and `RBLOCKS_MAIL_PORT`; when you change the backend port, update the `BLOCKS_*` URLs there too.

## Start

```sh
docker compose up -d
{{PM_RUN}} dev
```

`@rblocks/create` already migrated the database and created your admin account and the OAuth clients the app and its MCP endpoint use. On a fresh machine, run those steps by hand before `{{PM_RUN}} dev`:

```sh
docker compose run --rm -T backend migrate --current
printf '%s' "$ADMIN_PASSWORD" | docker compose run --rm -T backend create-user --email {{ADMIN_EMAIL}} --role admin --password-stdin --exists-ok
docker compose run --rm -T backend create-oauth-client --client-id {{OAUTH_CLIENT_ID}} --scopes content:read_published,content:read,publish:read,schema:sync --json
docker compose run --rm -T backend create-oauth-client --kind resource-server --client-id {{APP_NAME}}-mcp --json
```

Put the printed `clientId` and `clientSecret` pairs into `.env` as `BLOCKS_OAUTH_CLIENT_ID`/`BLOCKS_OAUTH_CLIENT_SECRET` and `BLOCKS_MCP_CLIENT_ID`/`BLOCKS_MCP_CLIENT_SECRET`.

After changing `POSTGRES_PASSWORD`, `DB_OWNER_PASSWORD` or `DB_CLIENT_PASSWORD` in `.env`, apply them to the running database with `docker compose up -d postgres && docker compose exec -T postgres sh /docker-entrypoint-initdb.d/01-rblocks.sh`. To rotate `BETTER_AUTH_SECRET`, add `BETTER_AUTH_SECRETS="2:<new>,1:<old>"` to the backend environment instead of replacing it (see Better Auth's [secret rotation](https://better-auth.com/docs/reference/security#secret-rotation) and the [`secrets` option](https://better-auth.com/docs/reference/options#secrets)); if the old secret is lost, run `docker compose run --rm -T backend reset-jwks`, restart the backend, and have users re-enrol two-factor authentication.

## Logs and traces

Open http://localhost:{{JAEGER_PORT}} to inspect traces from `{{APP_NAME}}-next` and `{{APP_NAME}}-backend`. `src/instrumentation.ts` enables Next.js instrumentation and propagates context to the backend; GraphQL and PostgreSQL spans show the internal queries. External resolver spans show validated, redacted inputs. Jaeger stores local traces in memory.

Use `LOG_LEVEL=debug` for more detail. The Next.js dev server uses `pino-pretty`; backend container logs are JSON. Logs include the active `trace_id` and `span_id`.

The selected tracing ports are `RBLOCKS_JAEGER_PORT` and `RBLOCKS_OTLP_PORT` in `.env`. If you change the latter, update `OTEL_EXPORTER_OTLP_ENDPOINT` too. Add owned external API origins to `RBLOCKS_TRACE_PROPAGATION_ORIGINS` to continue traces into them.

Before deployment, set `RBLOCKS_TRACE_INPUTS=false`, point both services at your collector and configure sampling. The backend's collector address is set separately in `docker-compose.yaml`. See the [observability guide](https://bowlingx.github.io/rblocks/docs/self-hosting/observability).

## Start over

`docker compose down -v` stops the stack and deletes the database and uploaded assets. Afterwards, `docker compose up -d` starts from scratch; repeat the migrate, admin and OAuth client steps above.

## Log in

Go to http://localhost:3000/rblocks/editor and sign in with the admin email and password you chose during setup. Password reset and verification mails land in Mailcrab at http://localhost:{{MAIL_PORT}}.

## Sign in with Google or another identity provider

Under **Administration › Identity providers** in the editor, add a provider with its client id and secret and register the callback URL `${BLOCKS_AUTH_ISSUER}/sso/callback/<providerId>` (for example `http://localhost:{{BACKEND_PORT}}/api/auth/sso/callback/google`) at the provider. Accounts are still invite-only; the provider only signs in people who already exist.

## Your first page

In the editor, create a page at the root and leave its slug empty; it becomes the homepage (`/`). Every other slug maps to `/<slug>`. Add a Hello World component, publish the page, and open http://localhost:3000.

## Schemas

The app ships one of each schema kind; `src/rblocks.ts` and `src/rblocks.client.tsx` hand them to `@rblocks/next`.

- Component: `src/lib/cms/schemas/hello-world.schema.ts` declares the props with `defineComponent`; the editor form is generated from it, `src/lib/cms/components/hello-world.tsx` renders them, and `src/lib/cms/registry.ts` registers both.
- Document: `src/lib/cms/document-types.ts` defines the `page` type, its SEO meta fields and which components a page may contain. `src/lib/cms/metadata.ts` maps those fields into the `generateMetadata` result of the public routes.
- Asset: `src/lib/cms/asset-metadata.ts` adds a copyright field to every asset in the library and exports the bound `asset()` field builder for component props.

To add a component, create a schema and a component, register both, and add the schema to the page's `allowedTypes`.

## Connect an AI agent

The MCP endpoint is http://localhost:3000/api/rblocks/mcp. Point an MCP client at it; the OAuth flow signs in through the editor. See the [MCP connectors guide](https://bowlingx.github.io/rblocks/docs/mcp-connectors).

## Upgrading

Bump `@rblocks/core` and `@rblocks/next` in `package.json` and `RBLOCKS_BACKEND_IMAGE` in `.env` to the same release, then:

```sh
{{PM}} install
docker compose pull
docker compose run --rm -T backend migrate --current
docker compose up -d
```

Until rblocks ships committed migrations, `migrate --current` re-runs the whole current migration whenever it changed between releases, which recreates the content schema. Export anything you need before upgrading.

## Learn more

- [Deployment](https://bowlingx.github.io/rblocks/docs/self-hosting/deployment): production URLs, S3, imgproxy and SMTP.
- [Backend CLI](https://bowlingx.github.io/rblocks/docs/self-hosting/cli): everything `docker compose run --rm -T backend <command>` can do.
- [Watermarks](https://bowlingx.github.io/rblocks/docs/self-hosting/watermarks): mark single images with `watermarks/ai-white.svg`, for example to disclose AI-generated content.
