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
import { redactSensitive } from '#observability/sensitive.js'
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
      serializers: {
        err: (error: Error) =>
          redactSensitive(pino.stdSerializers.errWithCause(error)),
      },
      formatters: {
        level: (label) => ({ level: label }),
        log: (fields) => redactSensitive(fields),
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

/** Logs the first failure of an outage and stays quiet until `recovered` ends it, which returns whether one was going on. `guard` runs a call against the failing service and returns `fallback()` when it fails. */
export function createOutageLog(
  level: 'error' | 'warn',
  fields: Record<string, unknown>,
  message: string,
) {
  let failing = false
  const failed = (error: unknown) => {
    if (failing) return
    failing = true
    logger[level]({ ...fields, err: error }, message)
  }
  const recovered = () => {
    const ended = failing
    failing = false
    return ended
  }
  return {
    failed,
    recovered,
    async guard<T>(run: () => Promise<T>, fallback: () => T | Promise<T>) {
      try {
        const result = await run()
        recovered()
        return result
      } catch (error) {
        failed(error)
        return fallback()
      }
    },
  }
}

interface RedisConnectionEvents {
  on(event: 'error' | 'ready', listener: (error?: unknown) => void): unknown
}

/** Logs a Redis client's failure once per outage and its recovery, instead of every failed reconnect attempt. */
export function logRedisConnection(
  client: RedisConnectionEvents,
  fields: Record<string, unknown>,
) {
  const outage = createOutageLog('error', fields, 'Redis connection failed')
  client.on('error', outage.failed)
  client.on('ready', () => {
    if (outage.recovered()) logger.info(fields, 'Redis connection restored')
  })
}

export function flushLogs(): Promise<void> {
  return new Promise((resolve, reject) =>
    logger.flush((error) => (error ? reject(error) : resolve())),
  )
}

initializeLogging(env)
