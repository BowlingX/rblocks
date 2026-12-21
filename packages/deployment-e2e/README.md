# Deployment E2E

Runs the integration site and the backend the way a multi-instance production deployment does, on a local [kind](https://kind.sigs.k8s.io) cluster, and tests what only shows with several instances and releases:

- **Several instances**: two site replicas and two backend replicas share Valkey. A revalidation that reaches one site instance expires the page on the other, and Jaeger links the other instance's `rblocks.cache.sync` span to the `rblocks.cache.share` span that caused it.
- **Cache invalidation**: a publish purges the changed page from the CDN once, and once more after the trailing delay, although both instances receive it. A write to a live collection purges its listings. Changes made while the site could not reach the backend are replayed once it can again.
- **Version skew**: two builds of the site, `e2e-a` and `e2e-b`, with their own `NEXT_DEPLOYMENT_ID`. A browser that loaded a page from release A and navigates after release B took over loads the next page from scratch instead of mixing the releases.
- **CDN purges at start**: an instance purges every page only while its release rolls out. One that restarts later leaves the CDN alone and only checks the token, which its `rblocks.cdn.release` and `rblocks.cdn.verify` spans in Jaeger show, and rolling back counts as a new release.
- **Provisioning**: every `cluster:up` runs the backend's `provision` command as a Job, as a production deploy does.

## What runs in the cluster

| Deployment    | What it is                                                                                                                                                        |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site` (2)    | The `next-integration` image with `BLOCKS_CDN=cloudflare`, `BLOCKS_REDIS_URL` and tracing to Jaeger                                                               |
| `backend` (2) | The backend image, set up by the `provision` Job                                                                                                                  |
| `fake-cdn`    | A stand-in for Cloudflare: an edge on port 8080 that stores tagged pages as the documented cache rules do, and the purge API on port 8788 that evicts them by tag |
| `gate`        | A TCP proxy between the site and the backend's GraphQL endpoint, which a test closes to cut the site off                                                          |
| `postgres`    | The database, without persistence                                                                                                                                 |
| `valkey`      | The shared state of the instances                                                                                                                                 |
| `jaeger`      | Receives the traces of both site instances                                                                                                                        |

The fake CDN also enforces the free plan's purge rate and records every purge request with the address it came from, which `/__fake/purges` on port 8788 lists.

## Running it

You need Docker and `kubectl`. `cluster:up` uses `kind` from the `PATH`, or downloads the pinned release into `.cache/` and checks its checksum.

```sh
pnpm install
pnpm --filter @rblocks/deployment-e2e exec playwright install chromium
pnpm --filter @rblocks/deployment-e2e run cluster:up
pnpm --filter @rblocks/deployment-e2e run e2e
```

`cluster:up` builds the backend image and both site releases from the working tree, creates the cluster `rblocks-e2e` unless it exists, loads the images, provisions the backend and creates the `e2e-writer` client the tests write content with. Run it again after changing code: it rebuilds the images and restarts the deployments. Set `E2E_SKIP_BUILD=1` when the images are already built, and `E2E_CLUSTER` to use another cluster name.

`cluster:logs` prints the pods and their recent logs. `cluster:down` deletes the cluster.

While the cluster runs, look around with `kubectl --context kind-rblocks-e2e -n rblocks-e2e`, for example:

```sh
kubectl --context kind-rblocks-e2e -n rblocks-e2e port-forward svc/jaeger 16686
kubectl --context kind-rblocks-e2e -n rblocks-e2e port-forward svc/fake-cdn 8080 8788
```

Jaeger then shows the traces at http://localhost:16686, `http://localhost:8080` serves the site through the fake CDN, and `http://localhost:8788/__fake/purges` lists the purges.

The tests run in file order and leave the site on release A. Before they start, they roll the site back to release A and reopen the gate, should an earlier run have stopped halfway. They create their content with unique slugs, so they run again on the same cluster.

## CI

The **Deployment E2E** workflow builds the three images with the Docker workflow's layer cache, then runs `cluster:up` with `E2E_SKIP_BUILD=1` and the tests on pull requests that touch the stack. It uploads the Playwright report and prints the service logs when a test fails.
