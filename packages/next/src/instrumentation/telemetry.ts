import type { Configuration } from '@vercel/otel'

import { initializeLogging } from '@rblocks/core/logger'
import { registerOTel } from '@vercel/otel'

import type { Env } from '#env.js'

import { withTelemetryEnvironment } from '#env.js'
import { httpInstrumentations } from '#instrumentation/http.js'
import { previewRedaction } from '#instrumentation/preview-redaction.js'

const key = Symbol.for('@rblocks/next-telemetry')
const shared = globalThis as typeof globalThis & { [key]?: string }

export function propagationUrls(env: Env) {
  return [
    ...new Set(
      [
        env.BLOCKS_GRAPHQL_URL,
        env.BLOCKS_AUTH_URL,
        env.BLOCKS_SELF_URL,
        env.BLOCKS_INSTANCE_URL ?? `http://127.0.0.1:${env.PORT}`,
        ...env.RBLOCKS_TRACE_PROPAGATION_ORIGINS,
      ].map((url) => {
        const parsed = new URL(url)
        if (!['http:', 'https:'].includes(parsed.protocol))
          throw new Error('Tracing propagation origins must use HTTP or HTTPS')
        return `${parsed.origin}/`
      }),
    ),
  ]
}

export function registerTelemetry(
  env: Env,
  options: Configuration | false = {},
) {
  const serviceName =
    shared[key] || (options && options.serviceName) || env.OTEL_SERVICE_NAME
  initializeLogging({ ...env, OTEL_SERVICE_NAME: serviceName })
  if (options === false || env.OTEL_SDK_DISABLED || shared[key]) return
  const fetchConfig = {
    ...options.instrumentationConfig?.fetch,
    propagateContextUrls: [
      ...propagationUrls(env),
      ...(options.instrumentationConfig?.fetch?.propagateContextUrls ?? []),
    ],
  }
  withTelemetryEnvironment(serviceName, () =>
    registerOTel({
      ...options,
      spanProcessors: [
        previewRedaction,
        ...(options.spanProcessors ?? ['auto']),
      ],
      instrumentations:
        options.instrumentations ?? httpInstrumentations(fetchConfig),
      serviceName,
      instrumentationConfig: {
        ...options.instrumentationConfig,
        fetch: fetchConfig,
      },
    }),
  )
  shared[key] = serviceName
}
