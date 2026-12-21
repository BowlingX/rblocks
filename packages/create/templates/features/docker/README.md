## Run in production with Docker

`compose.production.yaml` runs this site, the rblocks backend, PostgreSQL and imgproxy on any machine with Docker. The site's image is built from the `Dockerfile`, reads all its settings at startup and runs on any container platform.

You need:

- A domain with DNS records for `www`, `cms` and `media`. The site and the backend must share a domain, because the editor's session cookie does not cross sites.
- An S3-compatible bucket for uploads, for example Hetzner Object Storage or DigitalOcean Spaces. `provision` sets its CORS rules; if the access key may not do that, allow `PUT` from the site's origin yourself and set `PROVISION_FLAGS=--skip-cors` in `.env.docker`.
- An SMTP provider for invitations and password resets.
- A reverse proxy that terminates HTTPS.
- While the rblocks packages and the backend image are private: `NPM_TOKEN` (reads `@rblocks/*`) in `.env.docker`, and `docker login ghcr.io` with a GitHub token that has `read:packages`.

Then:

1. Set `DOMAIN` in `.env.docker`, check `PROVISION_ADMIN_EMAIL`, and fill in the `S3_*` and `SMTP_*` settings. The file also holds generated secrets; it never goes into git, so keep a copy somewhere safe.
2. Start the stack:

   ```sh
   NEXT_DEPLOYMENT_ID=$(git rev-parse HEAD) docker compose --env-file .env.docker up -d --build
   ```

   `NEXT_DEPLOYMENT_ID` names the release, so browsers still showing the previous one load the page again instead of failing on files the new release no longer has.

3. Point the reverse proxy at the local ports. It must forward WebSockets and set `Host`, `X-Forwarded-For`, `X-Forwarded-Host` and `X-Forwarded-Proto`, as [Caddy](https://caddyserver.com) does by default:

   ```
   www.example.com {
     reverse_proxy 127.0.0.1:3000
   }
   cms.example.com {
     reverse_proxy 127.0.0.1:9005
   }
   media.example.com {
     reverse_proxy 127.0.0.1:8080
   }
   ```

4. Sign in at `https://www.<DOMAIN>/rblocks/editor` with `PROVISION_ADMIN_EMAIL` and `PROVISION_ADMIN_PASSWORD` from `.env.docker`.

To run an image built elsewhere, for example by GitHub Actions, set `SITE_IMAGE` in `.env.docker` to its reference. Then start and update the site without `--build`:

```sh
docker compose --env-file .env.docker pull site
docker compose --env-file .env.docker up -d
```

The `provision` service runs before the backend starts: it creates the database roles, applies the migrations, creates the admin and the app's OAuth clients, and allows uploads from the site to the bucket.

### Upgrading

1. Back up the database.
2. Bump `@rblocks/core` and `@rblocks/next` in `package.json` and the `rblocks-backend` image at the top of `compose.production.yaml` to the same release, and run `{{PM}} install` to update the lockfile.
3. Apply the migrations while the running version keeps serving:

   ```sh
   docker compose --env-file .env.docker run --rm provision
   ```

4. Only if that succeeds, start the new version. Skipping step 3 stops the running backend first, and it stays down when `provision` fails.

   ```sh
   NEXT_DEPLOYMENT_ID=$(git rev-parse HEAD) docker compose --env-file .env.docker up -d --build
   ```

   With an image built elsewhere, publish the new one first and run `pull site` and `up -d` instead, as shown above.

Until rblocks ships committed migrations, a release that changes the current migration fails in step 3 with "The current migration changed since it was applied". Set the image back to stay on the running version. Adding `-e PROVISION_ALLOW_SCHEMA_RESET=true` after `--rm` runs it anyway and deletes all content, users and OAuth clients.
