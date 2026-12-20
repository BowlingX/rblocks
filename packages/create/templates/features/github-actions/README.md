## GitHub Actions

`.github/workflows/site-image.yml` builds the site's image from the `Dockerfile`, which also type-checks the site. This project must be the root of its GitHub repository.

- A pull request is only built, so you see whether it works before you merge it.
- A push to `main` publishes the image as `ghcr.io/<owner>/<repository>:latest`, and as `:sha-<commit>` to go back to.
- Every Monday `latest` is rebuilt with current system packages, and also published under the date, like `:20260105`.

`.github/workflows/actions.lock` pins every action to a commit, and GitHub refuses to run the workflow when the two don't match. Dependabot updates both. After changing an action yourself, run `gh extension install github/gh-actions-lock` once and then `gh actions-lock`.

`.github/dependabot.yml` opens weekly pull requests for npm packages, container images and actions. It leaves out `@rblocks/*`, which you upgrade together with the backend, and new major versions of PostgreSQL, which need a data migration.

While the rblocks packages are private, add a token that reads `@rblocks/*` before the first push. Dependabot and its pull requests only see their own secrets, so it goes in twice:

```sh
gh secret set NPM_TOKEN
gh secret set NPM_TOKEN --app dependabot
```

The workflow publishes no provenance, build summary or build record, because they would contain the token.

The image is built for x86 servers. For an ARM server, set `runs-on: ubuntu-24.04-arm` in the workflow.
