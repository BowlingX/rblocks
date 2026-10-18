import { isSpanContextValid, trace } from '@opentelemetry/api'
import { createRequire } from 'node:module'
import pino, {
  type DestinationStream,
  type LevelWithSilent,
  type Logger,
} from 'pino'

import { logContext } from '#logger/context.js'
import { configureDiagnostics, configureInputCapture } from '#observability'
import {
  parseObservabilityEnv,
  type ObservabilityEnv,
} from '#observability/env'
export { withLogContext } from '#logger/context.js'

export interface LoggerOptions {
  level?: LevelWithSilent
  format?: 'auto' | 'json' | 'pretty'
  destination?: DestinationStream
}

const require = createRequire(import.meta.url)
const envKey = Symbol.for('@rblocks/logging-env')
const sharedEnv = globalThis as typeof globalThis & {
  [envKey]?: ObservabilityEnv
}
const env = (sharedEnv[envKey] ??= parseObservabilityEnv())

function destination(format: string): DestinationStream {
  if (
    format === 'pretty' ||
    (format === 'auto' && env.NODE_ENV === 'development')
  ) {
    try {
      const pretty = require('pino-pretty') as typeof import('pino-pretty')
      return pretty({
        colorize: process.stderr.isTTY,
        sync: true,
        destination: 2,
      })
    } catch {}
  }
  return pino.destination({ dest: 2, sync: false })
}

export function createLogger(options: LoggerOptions = {}): Logger {
  const level = options.level ?? env.LOG_LEVEL
  const format = options.format ?? env.LOG_FORMAT
  return pino(
    {
      level,
      serializers: { err: pino.stdSerializers.errWithCause },
      redact: {
        paths: [
          'password',
          'secret',
          'token',
          'authorization',
          'cookie',
          '*.password',
          '*.secret',
          '*.token',
          '*.authorization',
          '*.cookie',
          'headers.authorization',
          'headers.cookie',
          'headers["set-cookie"]',
          'req.headers.authorization',
          'req.headers.cookie',
          'res.headers["set-cookie"]',
        ],
        censor: '[Redacted]',
      },
      mixin() {
        const span = trace.getActiveSpan()?.spanContext()
        return {
          service: env.OTEL_SERVICE_NAME || 'rblocks',
          ...logContext(),
          ...(span && isSpanContextValid(span)
            ? {
                trace_id: span.traceId,
                span_id: span.spanId,
                trace_flags: span.traceFlags.toString(16).padStart(2, '0'),
              }
            : {}),
        }
      },
    },
    options.destination ?? destination(format),
  )
}

const key = Symbol.for('@rblocks/logger')
const shared = globalThis as typeof globalThis & { [key]?: Logger }
export const logger = (shared[key] ??= createLogger())

export function initializeLogging(
  config: ObservabilityEnv = parseObservabilityEnv(),
) {
  Object.assign(env, config)
  logger.level = config.LOG_LEVEL
  configureDiagnostics(logger)
  configureInputCapture(
    config.RBLOCKS_TRACE_INPUTS ?? config.NODE_ENV === 'development',
  )
}

export function flushLogs(): Promise<void> {
  return new Promise((resolve, reject) =>
    logger.flush((error) => (error ? reject(error) : resolve())),
  )
}

initializeLogging(env)
