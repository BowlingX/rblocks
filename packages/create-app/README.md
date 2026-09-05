# @rblocks/create-app

Scaffolds a rblocks site: a Next.js app with the collaborative editor, public page rendering and the MCP server route, plus a Docker Compose stack running the rblocks backend, PostgreSQL, an S3-compatible store, imgproxy and a mail catcher. After copying the template it installs dependencies, starts the stack, applies the database migrations, creates your admin account and the OAuth client the app uses, and prints where to log in.

```sh
npx @rblocks/create-app my-site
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

Each release of `@rblocks/create-app` pins the exact `@rblocks/core`, `@rblocks/next` and backend image versions it was released with; they are read from this package's own manifest at scaffold time.

## Optional features

`templates/features/<name>/` holds an overlay: `feature.json` declares package.json merges, gitignore lines, environment keys and a README section, and `files/` is copied over the base template. The first feature is `service-worker`, the installable editor shell.

## Development

`pnpm lint-ts` type-checks the CLI and scaffolds every template variant into `.variants/` to type-check it against the built `@rblocks/core`, `@rblocks/mcp` and `@rblocks/next` (run through turbo so the libraries are built first). `pnpm test` covers the scaffolding, secret generation, argument parsing and the Docker orchestration with a recorded runner.
