import { parseEnv } from '@henriquecarv/znv'
import * as z from 'zod'

const endpoint = z.url({ protocol: /^(?:https?|unix)$/u }).optional()
const protocol = z.enum(['grpc', 'http/protobuf', 'http/json']).optional()

export const observabilityEnvSchema = {
  NODE_ENV: z.string().optional(),
  LOG_LEVEL: z
    .string()
    .default('info')
    .transform((level) => level.toLowerCase())
    .pipe(
      z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']),
    ),
  LOG_FORMAT: z.enum(['auto', 'json', 'pretty']).default('auto'),
  OTEL_SERVICE_NAME: z.string().optional(),
  OTEL_SDK_DISABLED: z
    .string()
    .optional()
    .transform((value) => value?.trim().toLowerCase() === 'true'),
  OTEL_EXPORTER_OTLP_ENDPOINT: endpoint,
  OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: endpoint,
  OTEL_EXPORTER_OTLP_PROTOCOL: protocol,
  OTEL_EXPORTER_OTLP_TRACES_PROTOCOL: protocol,
  OTEL_EXPORTER_OTLP_HEADERS: z.string().optional(),
  OTEL_EXPORTER_OTLP_TRACES_HEADERS: z.string().optional(),
  OTEL_TRACES_EXPORTER: z.string().optional(),
  OTEL_TRACES_SAMPLER: z.string().optional(),
  OTEL_TRACES_SAMPLER_ARG: z.string().optional(),
  RBLOCKS_TRACE_INPUTS: z.boolean().optional(),
}

export function parseObservabilityEnv(
  source: Record<string, string | undefined> = process.env,
) {
  return parseEnv(source, observabilityEnvSchema)
}

export type ObservabilityEnv = ReturnType<typeof parseObservabilityEnv>

/** Whether traces have an exporter; without one, hosts load and patch nothing. A Unix socket endpoint, such as the one Docker BuildKit sets in build steps, has none. */
export function tracesConfigured(env: ObservabilityEnv) {
  if (env.OTEL_SDK_DISABLED || env.OTEL_TRACES_EXPORTER === 'none') return false
  const target =
    env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT || env.OTEL_EXPORTER_OTLP_ENDPOINT
  if (target?.startsWith('unix:')) return false
  return Boolean(target || env.OTEL_TRACES_EXPORTER)
}
