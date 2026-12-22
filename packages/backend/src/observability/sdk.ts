import { diag, DiagLogLevel } from '@opentelemetry/api'
import { HttpInstrumentation } from '@opentelemetry/instrumentation-http'
import { IORedisInstrumentation } from '@opentelemetry/instrumentation-ioredis'
import { PgInstrumentation } from '@opentelemetry/instrumentation-pg'
import { UndiciInstrumentation } from '@opentelemetry/instrumentation-undici'
import { resourceFromAttributes } from '@opentelemetry/resources'
import { NodeSDK } from '@opentelemetry/sdk-node'
import { logger } from '@rblocks/core/logger'
import { IOREDIS_INSTRUMENTATION_CONFIG } from '@rblocks/core/observability'
import { createAddHookMessageChannel } from 'import-in-the-middle'
import {
  register as registerSyncHooks,
  supportsSyncHooks,
} from 'import-in-the-middle/register-hooks.mjs'
import { register } from 'node:module'

import { telemetryConfig } from '#observability/env.js'
import { HTTP_REDACTION } from '#observability/http-redaction.js'

function forwardDiagnostics() {
  const otel = logger.child({ component: 'otel' })
  const forward =
    (level: 'error' | 'warn' | 'info' | 'debug' | 'trace') =>
    (message: string, ...details: unknown[]) =>
      otel[level]({ details }, message)
  diag.setLogger(
    {
      error: forward('error'),
      warn: forward('warn'),
      info: forward('info'),
      debug: forward('debug'),
      verbose: forward('trace'),
    },
    DiagLogLevel.WARN,
  )
}

const createInstrumentations = () => [
  new HttpInstrumentation({
    ignoreIncomingRequestHook: (request) =>
      request.url?.split('?')[0] === '/healthz',
    ...HTTP_REDACTION,
  }),
  new UndiciInstrumentation(),
  new IORedisInstrumentation(IOREDIS_INSTRUMENTATION_CONFIG),
  new PgInstrumentation({
    enhancedDatabaseReporting: false,
    requireParentSpan: true,
  }),
]

function startSdk(instrumentations: ReturnType<typeof createInstrumentations>) {
  forwardDiagnostics()
  const sdk = new NodeSDK({
    resource: resourceFromAttributes({
      'service.name': telemetryConfig.OTEL_SERVICE_NAME,
      'service.version': telemetryConfig.RBLOCKS_VERSION,
    }),
    logRecordProcessors: [],
    metricReaders: [],
    instrumentations,
  })
  sdk.start()
  return sdk
}

/** Hooks only the modules the instrumentations patch, then starts the SDK. */
export async function startTracing() {
  if (supportsSyncHooks()) {
    const instrumentations = createInstrumentations()
    registerSyncHooks({
      include: instrumentations.flatMap((instrumentation) =>
        instrumentation.getModuleDefinitions().map(({ name }) => name),
      ),
    })
    return startSdk(instrumentations)
  }
  const { registerOptions, waitForAllMessagesAcknowledged } =
    createAddHookMessageChannel()
  register(
    '@opentelemetry/instrumentation/hook.mjs',
    import.meta.url,
    registerOptions,
  )
  const sdk = startSdk(createInstrumentations())
  await waitForAllMessagesAcknowledged()
  return sdk
}
