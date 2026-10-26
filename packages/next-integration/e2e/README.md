# Next.js integration tests

These tests run the production integration app with [Next testmode](https://github.com/vercel/next.js/blob/canary/packages/next/src/experimental/testmode/playwright/README.md) and MSW. The `msw` fixture in `fixtures.ts` answers the server's backend fetches through msw's `getResponse`, since Next's own msw fixture still calls msw 2's `handleRequest`. Next handles the real route, cookies, server rendering, navigation and server actions; MSW replaces backend HTTP, including JWKS and GraphQL. No running CMS database is needed for this suite.

From the repository root:

```sh
pnpm install
pnpm exec turbo run build-lib --filter=@rblocks/next
pnpm --filter @rblocks/next-integration exec playwright install chromium
pnpm --filter @rblocks/next-integration test-e2e
```

The runner builds and starts Next on port 3100, uses `.next-e2e`, enables `experimental.testProxy` only under `RBLOCKS_E2E=1`, and disables background backend subscriptions with `BLOCKS_CACHE_INVALIDATION=off`. Published content is allowed to degrade during the build because backend mocks attach to individual test requests. Each case uses fresh browser cookies and distinct page paths. Production caches remain enabled so the suite can check draft/live isolation. The signing key in this directory is public test data. The server log can show an occasional "`Math.random()` while prerendering" error: msw numbers each intercepted backend request with `Math.random()`, sometimes inside a render. Production servers have no interceptor. Background revalidations can run outside a test's request context; testmode then cannot route their CMS fetches to the mocks, so they log `fetch failed` for `backend.rblocks.test` without affecting results.

`e2e/` is an ES module scope (`e2e/package.json`), so tests import public entries such as `@rblocks/core/preview` from the built libraries and `msw` directly. `backend.ts` assembles the handlers in `backend/`, grouped by API responsibility. GraphQL fixtures and recorded calls use the operation result and variable types from core's generated MSW module, which includes unmasked fragment fields. Run `pnpm --filter @rblocks/core codegen` after changing queries, then `pnpm --filter @rblocks/next-integration lint-ts` to check the fixtures. The generated browser handler helpers target `/api/graphql`; E2E handlers use the test backend's absolute URL because MSW runs in Node. Unregistered operations are not matched by a catch-all content response.

Coverage includes the same-origin `POST` start and exit, refused tokens (401) and destinations (400) that leave no preview or Draft Mode cookie, cookie flags, metadata, site-wide navigation, symbols, simulated time, variant pins, draft collection pagination with the `content:read` machine token, silent renewal of ended sessions through the editor login, and preview ending with an inline notice when that login is gone. The `preview` fixture posts with `fetch` from a site page, so Next testmode routes the route's backend fetches to the test's MSW handlers and the browser sends its real `Origin` and `Sec-Fetch-Site` headers. The mocked token endpoint issues the draft token only for the `content:read` scope, and draft operations refuse any other bearer. Backend integration tests separately verify token issuance with its session/permission checks and that preview tokens are refused as API bearers; backend document/symbol suites verify variant-selection semantics.

This provides a browser-test foundation toward #145. The full compose-stack login/edit/publish flow remains separate from these mocked-backend integration tests.

## Coverage for Fallow

To measure the server components, metadata, routes, server actions and client components exercised by Playwright:

```sh
pnpm test-ci   # unit coverage, writes packages/*/coverage/coverage-final.json
pnpm --filter @rblocks/next-integration test-e2e:coverage
pnpm coverage:merge coverage/merged/coverage-final.json packages
pnpm fallow-audit --base develop --coverage coverage/merged/coverage-final.json
```

`test-e2e:coverage` runs the production E2E suite with Node's V8 coverage for `next start` and Playwright's Chromium [JS coverage](https://playwright.dev/docs/api/class-coverage) for every test. The coverage build also emits browser source maps. Afterwards both captures are converted with `v8-to-istanbul` into `coverage/e2e/coverage-final.json`, keeping only `packages/*/src` files, including core and next sources reached through their source maps. Build-time prerendering and the test runner are excluded. Raw captures stay in `coverage/e2e/raw` and `coverage/e2e/browser`. Each run clears only `coverage/e2e`.

`pnpm coverage:merge` (`scripts/merge-coverage.mts`) merges every `coverage-final.json` below the given directories, so unit, database and E2E coverage count together and Fallow computes exact CRAP scores. Rerun coverage after source changes and use the same checkout for collection and analysis.

## GitHub Actions reports

The CI workflow runs this suite in the separate **Playwright E2E** job on the same pushes and pull requests as the other tests. It builds the workspace libraries, installs Chromium, and runs `test-e2e:coverage` without a CMS database.

Playwright's built-in `github` reporter adds failure annotations. Its JUnit output feeds the existing test-report action, producing **Playwright E2E Results** and an Actions summary for pushes and pull requests from this repository. Fork pull requests retain the native annotations and artifacts.

The job uploads these artifacts even when tests fail:

- **playwright-report**: the interactive HTML test report, with attached screenshots and traces (30 days).
- **playwright-test-results**: JUnit XML, screenshots and failure traces (30 days).
- **coverage-e2e-next-integration**: the converted `coverage-final.json` after a successful test run (7 days). The **Code smell detection** job merges it with the unit and database coverage before running Fallow. On `develop`, **Update badges** counts it toward the `next-integration` coverage badge, together with that package's unit coverage.

After downloading and extracting `playwright-report`, open it with `pnpm exec playwright show-report /path/to/extracted-report`. The HTML report lets you inspect failed steps and open the trace viewer. Locally, the same HTML and JUnit reports are generated by both E2E commands.
