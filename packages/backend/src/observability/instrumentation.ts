import { diag, DiagLogLevel } from '@opentelemetry/api'
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http'
import { IORedisInstrumentation } from '@opentelemetry/instrumentation-ioredis'
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg'
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici'
import { resourceFromAttributes } from '@opentelemetry/resources'
import { NodeSDK } from '@opentelemetry/sdk-node'
import { initializeLogging, logger, flushLogs } from '@rblocks/core/logger'
import { register } from 'node:module'

import { telemetryConfig } from '#observability/env.js'

const key = Symbol.for('@rblocks/backend-telemetry')
interface TelemetryState {
  sdk?: NodeSDK
  started: boolean
  shutdown?: Promise<void>
}
const shared = globalThis as typeof globalThis & { [key]?: TelemetryState }
const state = (shared[key] ??= { started: false })

function telemetryEnabled() {
  return (
    !telemetryConfig.OTEL_SDK_DISABLED &&
    (telemetryConfig.OTEL_EXPORTER_OTLP_ENDPOINT ||
      telemetryConfig.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ||
      telemetryConfig.OTEL_TRACES_EXPORTER)
  )
}

function createTelemetrySdk() {
  return new NodeSDK({
    resource: resourceFromAttributes({
      'service.name': telemetryConfig.OTEL_SERVICE_NAME,
      'service.version': telemetryConfig.RBLOCKS_VERSION,
    }),
    logRecordProcessors: [],
    metricReaders: [],
    instrumentations: [
      new HttpInstrumentation({
        ignoreIncomingRequestHook: (request) =>
          request.url?.split('?')[0] === '/healthz',
      }),
      new UndiciInstrumentation(),
      new IORedisInstrumentation({
        requireParentSpan: false,
        dbStatementSerializer: (command) => command,
      }),
      new PgInstrumentation({
        enhancedDatabaseReporting: false,
        requireParentSpan: true,
      }),
    ],
  })
}

export function startTelemetry() {
  initializeLogging(telemetryConfig)
  if (state.started) return
  state.started = true
  if (!telemetryEnabled()) return

  register('@opentelemetry/instrumentation/hook.mjs', import.meta.url)
  diag.setLogger(
    {
      error: (...args) =>
        logger.error(
          { component: 'otel', details: args },
          'OpenTelemetry error',
        ),
      warn: (...args) =>
        logger.warn(
          { component: 'otel', details: args },
          'OpenTelemetry warning',
        ),
      info: (...args) =>
        logger.info({ component: 'otel', details: args }, 'OpenTelemetry'),
      debug: (...args) =>
        logger.debug({ component: 'otel', details: args }, 'OpenTelemetry'),
      verbose: (...args) =>
        logger.trace({ component: 'otel', details: args }, 'OpenTelemetry'),
    },
    DiagLogLevel.WARN,
  )
  state.sdk = createTelemetrySdk()
  state.sdk.start()
}

export function shutdownTelemetry(): Promise<void> {
  return (state.shutdown ??= (async () => {
    try {
      await state.sdk?.shutdown()
    } finally {
      await flushLogs()
    }
  })())
}
