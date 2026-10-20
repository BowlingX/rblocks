# @rblocks/create

Scaffolds a Next.js application with rblocks as editor.

```sh
pnpm create @rblocks my-site
# or
npm create @rblocks@latest my-site
# or
yarn create @rblocks my-site
```

## Options

Every prompt has a flag and an environment variable, so the command also runs unattended:

| Flag                | Environment                      | Meaning                                                                    |
| ------------------- | -------------------------------- | -------------------------------------------------------------------------- |
| `<dir>`             |                                  | Project directory (must be empty or absent)                                |
| `--admin-email`     | `RBLOCKS_ADMIN_EMAIL`            | Admin account email                                                        |
| `--admin-password`  | `RBLOCKS_ADMIN_PASSWORD`         | Admin account password (8 to 128 characters)                               |
| `--oauth-client-id` | `RBLOCKS_OAUTH_CLIENT_ID`        | Machine client id for the app (default `<name>-web`)                       |
| `--with <feature>`  | `RBLOCKS_WITH` (comma-separated) | Optional features, e.g. `service-worker`                                   |
| `--package-manager` | `RBLOCKS_PACKAGE_MANAGER`        | `pnpm`, `npm` or `yarn` (default: the one that ran the command)            |
| `--backend-image`   | `RBLOCKS_BACKEND_IMAGE`          | Backend image reference (default: the release this version was built with) |
| `--skip-install`    | `RBLOCKS_SKIP_INSTALL=1`         | Do not install dependencies                                                |
| `--skip-docker`     | `RBLOCKS_SKIP_DOCKER=1`          | Do not start or provision the Docker stack                                 |
| `--no-interaction`  | `RBLOCKS_NO_INTERACTION=1`       | Never prompt; missing required values fail with a usage error              |

Each release pins the `@rblocks/core`, `@rblocks/next` and backend image versions it was built with.

**Note**: In case bootstrapping fails (for whatever reason), you can rerun the command (with the same project-name); It will then try to continue where it left off.

## Optional features

`--with service-worker` adds an installable editor shell that stays available offline.

## Local tracing

Generated projects include Jaeger and Next.js instrumentation. The setup summary prints the traces URL. `.env` controls `LOG_LEVEL`, OTLP export and resolver input capture; set `RBLOCKS_TRACE_INPUTS=false` before deploying. See the [observability guide](https://bowlingx.github.io/rblocks/docs/self-hosting/observability).
