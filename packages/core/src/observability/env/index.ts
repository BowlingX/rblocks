import { parseEnv } from '@henriquecarv/znv'
import * as z from 'zod'

const endpoint = z.url({ protocol: /^https?$/u }).optional()
const protocol = z.enum(['grpc', 'http/protobuf', 'http/json']).optional()

export const observabilityEnvSchema = {
  NODE_ENV: z.string().optional(),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
  LOG_FORMAT: z.enum(['auto', 'json', 'pretty']).default('auto'),
  OTEL_SERVICE_NAME: z.string().optional(),
  OTEL_SDK_DISABLED: z.boolean().default(false),
  OTEL_EXPORTER_OTLP_ENDPOINT: endpoint,
  OTEL_EXPORTER_OTLP_TRACES_ENDPOINT: endpoint,
  OTEL_EXPORTER_OTLP_PROTOCOL: protocol,
  OTEL_EXPORTER_OTLP_TRACES_PROTOCOL: protocol,
  OTEL_EXPORTER_OTLP_HEADERS: z.string().optional(),
  OTEL_EXPORTER_OTLP_TRACES_HEADERS: z.string().optional(),
  OTEL_TRACES_EXPORTER: z.string().optional(),
  OTEL_TRACES_SAMPLER: z
    .enum([
      'always_on',
      'always_off',
      'traceidratio',
      'parentbased_always_on',
      'parentbased_always_off',
      'parentbased_traceidratio',
    ])
    .optional(),
  OTEL_TRACES_SAMPLER_ARG: z.string().optional(),
  RBLOCKS_TRACE_INPUTS: z.boolean().optional(),
}

export function parseObservabilityEnv(
  source: Record<string, string | undefined> = process.env,
) {
  return parseEnv(source, observabilityEnvSchema)
}

export type ObservabilityEnv = ReturnType<typeof parseObservabilityEnv>
