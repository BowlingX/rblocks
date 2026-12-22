import type { Configuration } from '@vercel/otel'

import { processShared } from '@rblocks/core/internal/utils/process-shared.js'
import { initializeLogging } from '@rblocks/core/logger'
import { tracesConfigured } from '@rblocks/core/observability/env'

import type { Env } from '#env.js'

import { instanceUrl, withTelemetryEnvironment } from '#env.js'

const registration = () =>
  processShared('telemetry', null, (): { serviceName?: string } => ({}))

export function propagationUrls(env: Env) {
  return [
    ...new Set(
      [
        env.BLOCKS_GRAPHQL_URL,
        env.BLOCKS_AUTH_URL,
        env.BLOCKS_SELF_URL,
        instanceUrl(env),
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

function exportsTraces(env: Env, options: Configuration) {
  if (env.OTEL_SDK_DISABLED) return false
  return (
    tracesConfigured(env) ||
    Boolean(
      options.traceExporter ||
      options.spanProcessors?.length ||
      process.env['VERCEL_OTEL_ENDPOINTS'],
    )
  )
}

export async function registerTelemetry(
  env: Env,
  options: Configuration | false = {},
) {
  const registered = registration()
  const serviceName =
    registered.serviceName ||
    (options && options.serviceName) ||
    env.OTEL_SERVICE_NAME
  initializeLogging({ ...env, OTEL_SERVICE_NAME: serviceName })
  if (
    options === false ||
    registered.serviceName ||
    !exportsTraces(env, options)
  )
    return
  registered.serviceName = serviceName
  const [{ registerOTel }, { httpInstrumentations }, { redactRequestTarget }] =
    await Promise.all([
      import('@vercel/otel'),
      import('#instrumentation/http.js'),
      import('#instrumentation/redact-target.js'),
    ])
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
      instrumentations:
        options.instrumentations ?? httpInstrumentations(fetchConfig),
      spanProcessors: [
        ...(options.spanProcessors ?? ['auto' as const]),
        redactRequestTarget,
      ],
      serviceName,
      instrumentationConfig: {
        ...options.instrumentationConfig,
        fetch: fetchConfig,
      },
    }),
  )
}
