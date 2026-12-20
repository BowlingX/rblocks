## Run on your own server

Every push to `main` builds the site's image and deploys it to your server. `compose.production.yaml` runs the site, the rblocks backend, PostgreSQL and imgproxy there, and `compose.vps.yaml` adds [Caddy](https://caddyserver.com), which gets the HTTPS certificates. `deploy/server/cloud-config.yaml` describes the server itself: Docker, a firewall, automatic security updates and nightly backups.

You need:

- A server with Ubuntu 24.04 or newer, 4 GB of memory and an x86 processor, for example at [Hetzner](https://www.hetzner.com/cloud) or [DigitalOcean](https://www.digitalocean.com/products/droplets). Add your SSH key when you create it, and use it for nothing else. If you paste `deploy/server/cloud-config.yaml` as its cloud config (Hetzner) or user data (DigitalOcean), it is locked down from the first start; otherwise step 3 does that.
- A domain. The site and the backend must share it, because the editor's session cookie does not cross sites.
- A private S3-compatible bucket without versioning, for uploads and backups, for example Hetzner Object Storage or DigitalOcean Spaces.
- An SMTP provider for invitations and password resets. Hetzner and DigitalOcean block the usual mail ports, so use one that also listens on another, like Resend on 2587.
- Node.js 22.18 or newer, and the [GitHub CLI](https://cli.github.com), signed in with `gh auth login` as an admin of the repository.

Then:

1. Push this repository to GitHub, for example with `gh repo create --private --source . --push`.
2. Set `DOMAIN` in `.env.docker`, check `PROVISION_ADMIN_EMAIL`, and fill in the `S3_*` and `SMTP_*` settings. While the backend image is private, also set `GHCR_USERNAME` and `GHCR_TOKEN`. The file also holds generated secrets; it never goes into git, so keep a copy somewhere safe.
3. Prepare the server:

   ```sh
   {{PM_RUN}} server:setup root@<address of the server>
   ```

4. Create the DNS records it prints: `www`, `cms`, `media` and the domain itself, which redirects to `www`.
5. Deploy with `gh workflow run deploy.yml`. From now on, every push to `main` does.
6. Sign in at `https://www.<DOMAIN>/rblocks/editor` with `PROVISION_ADMIN_EMAIL` and `PROVISION_ADMIN_PASSWORD` from `.env.docker`.

After changing `.env.docker` or `cloud-config.yaml`, run steps 3 and 5 again. Keep secrets out of `cloud-config.yaml`: the provider stores it, and every program on the server can read it.

### Deployments

A deployment migrates the database while the running version keeps serving, then starts the new one and waits until it is healthy. If that fails, the previous release starts again and the workflow fails. A migration stays either way. To go back to an older release, run the "Deploy" workflow of that push again.

Whoever can push to `main` controls the server. `server:setup` stores the deploy key in the `production` environment of the GitHub repository, which only workflows on `main` can use. For a private repository, that needs GitHub Pro, Team or Enterprise; on the free plan, everyone who can push to any branch can deploy, and the command says so. Anyone with write access to the repository can still publish a site image, so give it only to people you trust. To approve deployments first, add required reviewers to that environment; for a private repository, only GitHub Enterprise has them.

### On the server

`site` runs Docker Compose for the live release:

```sh
site ps
site logs --follow backend
site run --rm -T backend --help
```

Ubuntu, Docker and Tailscale update themselves, and the server restarts at 04:30 when an update needs it. Container images change with your repository: Dependabot opens pull requests for them.

### Backups

Every night the database is saved to `/srv/site/backups` and to `backups/` in the bucket, where every server has a folder of its own. Seven daily and twelve monthly backups are kept. Before every backend upgrade there is another one, which stays on the server for 90 days and in the bucket until you delete it. Uploads are only in the bucket. When the last nightly backup is more than two days old, the next deployment shows a warning.

```sh
site backup before-cleanup
site restore
site restore daily-1
```

Without a name, `site restore` lists the backups on the server and in the bucket. With one, it replaces the whole database. It saves the current state as `before-restore` first, and goes back to it when the site does not start with the restored one.

To move to a new server, set it up with the same `.env.docker`, deploy, and restore a backup from the folder of the old one, like `site restore web-1a2b3c4d/daily-1`.

### SSH

The server takes no passwords, and only connections with a post-quantum key exchange, so nobody can decrypt recorded traffic later with a quantum computer. OpenSSH 9.0 and newer have one. The deploy key itself is Ed25519: Ubuntu's OpenSSH has no post-quantum keys yet. Every `server:setup` replaces it.

### Close SSH with Tailscale

With [Tailscale](https://tailscale.com), only your own devices and the deploy workflow reach the server's SSH port. Follow [Close SSH with Tailscale](https://bowlingx.github.io/rblocks/docs/self-hosting/vps#close-ssh-with-tailscale), which ends with:

```sh
{{PM_RUN}} server:setup root@<address of the server> tailscale
```

### Upgrading

Bump `@rblocks/core` and `@rblocks/next` in `package.json` and the `rblocks-backend` image at the top of `compose.production.yaml` to the same release, run `{{PM}} install` to update the lockfile, and push.

Until rblocks ships committed migrations, a release that changes the current migration stops the deployment with "The current migration changed since it was applied", and the running version keeps serving. Set the image back to stay on it.
