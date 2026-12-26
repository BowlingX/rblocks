# @rblocks/create

Scaffolds a Next.js application with reactive blocks as editor.

```sh
pnpm create @rblocks my-site
# or
npm create @rblocks@latest my-site
# or
yarn create @rblocks my-site
```

## Options

Every prompt has a flag and an environment variable, so the command also runs unattended:

| Flag                  | Environment                      | Meaning                                                                                             |
| --------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------- |
| `<dir>`               |                                  | Project directory (empty, absent or holding an unfinished setup)                                    |
| `--admin-email`       | `RBLOCKS_ADMIN_EMAIL`            | Admin account email; with `--skip-docker` only needed for a feature that creates production secrets |
| `--admin-password`    | `RBLOCKS_ADMIN_PASSWORD`         | Admin account password (8 to 128 characters)                                                        |
| `--oauth-client-id`   | `RBLOCKS_OAUTH_CLIENT_ID`        | Machine client id for the app (default `<name>-web`)                                                |
| `--with <feature>`    | `RBLOCKS_WITH` (comma-separated) | Optional features, e.g. `service-worker`                                                            |
| `--input NAME=value`  | `RBLOCKS_<NAME>`                 | A value a feature asks for, repeatable                                                              |
| `--package-manager`   | `RBLOCKS_PACKAGE_MANAGER`        | `pnpm`, `npm` or `yarn` (default: the one that ran the command)                                     |
| `--backend-image`     | `RBLOCKS_BACKEND_IMAGE`          | Backend image reference (default: the release this version was built with)                          |
| `--skip-install`      | `RBLOCKS_SKIP_INSTALL=1`         | Do not install dependencies                                                                         |
| `--skip-docker`       | `RBLOCKS_SKIP_DOCKER=1`          | Do not start or provision the Docker stack                                                          |
| `--skip-git`          | `RBLOCKS_SKIP_GIT=1`             | Do not create a git repository                                                                      |
| `--no-interaction`    | `RBLOCKS_NO_INTERACTION=1`       | Never prompt; missing required values fail with a usage error                                       |
| `--app <port>-<code>` |                                  | Let the reactive blocks app on this Mac run the setup; the app shows the value                      |

Each release pins the `@rblocks/core`, `@rblocks/next` and backend image versions it was built with. With pnpm 10.16 or newer, a project outside a pnpm workspace gets a `pnpm-workspace.yaml` that exempts `@rblocks/*` from pnpm's `minimumReleaseAge`, so a fresh release installs on its first day. It also allows the build scripts the chosen features depend on (`esbuild` for the service worker) and approves the agent skills of `@rblocks/core`, linked into `.agents/skills` and `.claude/skills`, so the first install needs no `pnpm approve`.

`package.json` records the package manager and version that installed the dependencies in `packageManager`, so Corepack and Docker builds install the lockfile with the same one.

Unless the directory is already inside a git repository, the scaffold becomes the first commit of a new repository on `main`. Without git installed, this step is skipped.

If a step fails, run the same command again: it continues at that step with the choices you made. Until the setup is done, `.rblocks-create.json` in the project directory remembers them; the admin password is not in it.

A download that fails is tried twice more. When port 3000 or one of the stack's ports is in use, the project gets the next free one.

## Add features later

```sh
pnpm create @rblocks add docker github-actions
```

Run it in the directory of an existing site. It creates the feature's files and extends `package.json`, `.gitignore`, the env files and `README.md`. A file you changed is never overwritten: if one is in the way, the command lists it and changes nothing. `add --help` lists the features and flags.

## Optional features

`--with service-worker` adds an installable editor shell that stays available offline.

`--with docker` adds a `Dockerfile`, a `compose.production.yaml` and a gitignored `.env.docker` with generated production secrets, to run the whole stack on any Docker host. `--with dockerfile` adds only the `Dockerfile`. See the [Docker guide](https://rblocks.dev/docs/self-hosting/docker).

`--with github-actions` adds a `Dockerfile`, a workflow that builds every pull request and publishes the site's image to `ghcr.io`, and a Dependabot configuration. It combines with `--with docker`.

`--with vps` adds everything to run the site on your own Ubuntu server, at Hetzner, DigitalOcean or any other provider: a cloud-init configuration, Caddy for HTTPS, nightly backups and a workflow that deploys every push. See the [server guide](https://rblocks.dev/docs/self-hosting/vps).

`--with railway` adds `.railway/railway.ts`, a `deploy/site/Dockerfile` and a gitignored `.env.railway` with generated production secrets, so `railway config apply` deploys the whole stack to [Railway](https://railway.com). It asks for the site, backend and image domains, the region, the mail provider and the mail sender domain:

```sh
pnpm create @rblocks my-site --with railway \
  --input SITE_DOMAIN=www.example.com --input CMS_DOMAIN=cms.example.com \
  --input MEDIA_DOMAIN=media.example.com
```

See the [Railway guide](https://rblocks.dev/docs/self-hosting/railway).

## Local tracing

Generated projects include Jaeger and Next.js instrumentation. The setup summary prints the traces URL. `.env` controls `LOG_LEVEL`, OTLP export and resolver input capture; set `RBLOCKS_TRACE_INPUTS=false` before deploying. See the [observability guide](https://rblocks.dev/docs/self-hosting/observability).
