# @rblocks/create

Scaffolds a rblocks site: a Next.js app with the collaborative editor, public page rendering and the MCP server route, plus a Docker Compose stack running the rblocks backend, PostgreSQL, an S3-compatible store, imgproxy and a mail catcher. After copying the template it installs dependencies, starts the stack, applies the database migrations, creates your admin account and the OAuth client the app uses, and prints where to log in.

```sh
pnpm create @rblocks my-site
# or
npm create @rblocks@latest my-site
# or
yarn create @rblocks my-site
```

With npm, flags for the command go after `--`, e.g. `npm create @rblocks@latest my-site -- --with service-worker`; pnpm and yarn forward them as they are. Running the package directly also works: `npx @rblocks/create my-site`.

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

In case bootstrapping fails (for whatever reason), you can rerun the command (with the same project-name); It will then try to continue where it left off. The database keeps its content; its role passwords, the JWT signing keys and the app's OAuth client secret are updated to the new `.env`. Two-factor enrolments are encrypted with the previous `BETTER_AUTH_SECRET` and must be set up again.

## Optional features

`--with service-worker` adds an installable editor shell that stays available offline. Without `--with`, the command asks about each feature interactively.
