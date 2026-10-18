# @rblocks/next

This is the Next.js integration package for rblocks.

## Instrumentation

```ts
import { createRegister } from '@rblocks/next/instrumentation'

export const register = createRegister()
```

Place this in `src/instrumentation.ts`. It initializes `@vercel/otel`, shared Node logging and cache invalidation subscriptions. Use `createRegister({ tracing: { serviceName: 'my-site' } })` for SDK options or `tracing: false` when the host already owns the SDK. See the [observability guide](https://bowlingx.github.io/rblocks/self-hosting/observability) for OTLP configuration and resolver tracing.
