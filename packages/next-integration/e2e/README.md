# Next.js integration tests

These tests run the production integration app with [Next testmode and MSW](https://github.com/vercel/next.js/blob/canary/packages/next/src/experimental/testmode/playwright/README.md#or-use-the-nextexperimentaltestmodeplaywrightmsw). Next handles the real route, cookies, server rendering, navigation and server actions; MSW replaces backend HTTP, including JWKS and GraphQL. No running CMS database is needed for this suite.

From the repository root:

```sh
pnpm install
pnpm exec turbo run build-lib --filter=@rblocks/next
pnpm --filter @rblocks/next-integration exec playwright install chromium
pnpm --filter @rblocks/next-integration test-e2e
```

The runner builds and starts Next on port 3100, uses `.next-e2e`, enables `experimental.testProxy` only under `RBLOCKS_E2E=1`, and disables background backend subscriptions. Published content is allowed to degrade during the build because backend mocks attach to individual test requests. Each case uses fresh browser cookies and distinct page paths. Production caches remain enabled so the suite can check draft/live isolation. The signing key in this directory is public test data.

`backend.ts` assembles the handlers in `backend/`, grouped by API responsibility. GraphQL fixtures and recorded calls use the operation result and variable types from core's generated MSW module, which includes unmasked fragment fields. Run `pnpm --filter @rblocks/core codegen` after changing queries, then `pnpm --filter @rblocks/next-integration lint-ts` to check the fixtures. The generated browser handler helpers target `/api/graphql`; E2E handlers use the test backend's absolute URL because MSW runs in Node. Unregistered operations are not matched by a catch-all content response.

Coverage includes preview entry/exit, invalid credentials and redirects, cookie flags, metadata, site-wide navigation, symbols, simulated time, variant pins, draft collection pagination and revoked access. Backend integration tests separately verify token issuance, live session/permission enforcement and read-only access against PostgreSQL; backend document/symbol suites verify variant-selection semantics.

This provides a browser-test foundation toward #145. The full compose-stack login/edit/publish flow remains separate from these mocked-backend integration tests.
