import { parseEnv } from '@henriquecarv/znv'
import { observabilityEnvSchema } from '@rblocks/core/observability/env'
import * as z from 'zod'

export const telemetryConfig = parseEnv(process.env, {
  ...observabilityEnvSchema,
  OTEL_SERVICE_NAME: observabilityEnvSchema.OTEL_SERVICE_NAME.transform(
    (value) => value || 'rblocks-backend',
  ),
  RBLOCKS_VERSION: z
    .string()
    .optional()
    .transform((value) => value || 'dev'),
})
