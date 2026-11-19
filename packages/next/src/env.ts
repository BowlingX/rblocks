import 'server-only'
import { NATIVE_APP_CLIENT_ID } from '@rblocks/core/auth-actions'
import { observabilityEnvSchema } from '@rblocks/core/observability/env'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'
import { parseEnv as parseEnvWith, type Schemas } from 'znv'
import * as z from 'zod'

export function isProductionBuild() {
  return process.env['NEXT_PHASE'] === PHASE_PRODUCTION_BUILD
}

const isProductionRuntime = () =>
  process.env.NODE_ENV === 'production' && !isProductionBuild()

function secret(placeholder: string, minLength = 16) {
  const schema = z.string().min(minLength)
  return isProductionRuntime() ? schema : schema.default(placeholder)
}

export const envSchema = {
  ...observabilityEnvSchema,
  OTEL_SERVICE_NAME: z.string().default('rblocks-next'),
  PORT: z.coerce.number().int().positive().max(65535).default(3000),
  RBLOCKS_TRACE_PROPAGATION_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((url) => url.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.url({ protocol: /^https?$/u }))),
  BLOCKS_BASE_URL: z.url().default('http://localhost:9005'),
  BLOCKS_GRAPHQL_URL: z.url().default('http://localhost:9005/api/graphql'),
  BLOCKS_COLLAB_URL: z
    .string()
    .default('ws://localhost:9005/api/collaboration'),
  BLOCKS_AUTH_URL: z.url().default('http://localhost:9005/api/auth'),
  BLOCKS_AUTH_ISSUER: z.url().default('http://localhost:9005/api/auth'),
  BLOCKS_OAUTH_CLIENT_ID: z.string().min(1).default('test'),
  BLOCKS_OAUTH_CLIENT_SECRET: z.string().min(1).default('test'),
  BLOCKS_SELF_URL: z.url().default('http://localhost:3000'),
  BLOCKS_INSTANCE_URL: z.url().optional(),
  BLOCKS_MCP_RESOURCE: z.url().optional(),
  BLOCKS_MCP_APP_URL: z.url().optional(),
  BLOCKS_REDIS_URL: z.url({ protocol: /^rediss?$/u }).optional(),
  BLOCKS_MCP_CLIENT_ID: secret('blocks-local-mcp', 1),
  BLOCKS_MCP_CLIENT_SECRET: secret('local-dev-only-rotate-in-prod-mcp'),
  BLOCKS_NATIVE_CLIENT_ID: z.string().min(1).default(NATIVE_APP_CLIENT_ID),
  BLOCKS_MCP_APP_SECRET: secret('thisisnotsuchagoodsecretreplaceme'),
  BLOCKS_REVALIDATE_SECRET: secret('thisisnotsuchagoodsecretplacereplaceme'),
  BLOCKS_EDITOR_SW: z.enum(['off', 'on', 'production']).default('off'),
  BLOCKS_PREVIEW_SECRET: secret(
    'thisisnotsuchagoodpreviewsecretplacereplaceme',
    32,
  ).optional(),
  BLOCKS_SCHEMA_SYNC: z.enum(['off', 'on']).default('on'),
  BLOCKS_CACHE_INVALIDATION: z.enum(['off', 'on']).default('on'),
} satisfies Schemas

export function parseEnv(
  source: Record<string, string | undefined> = process.env,
) {
  return parseEnvWith(source, envSchema)
}

export type Env = ReturnType<typeof parseEnv>

/** Where this instance answers requests from its own host. */
export const instanceUrl = (env: Env) =>
  env.BLOCKS_INSTANCE_URL ?? `http://127.0.0.1:${env.PORT}`

/** Registers with `serviceName` over `OTEL_SERVICE_NAME`; @vercel/otel treats any nonempty `OTEL_SDK_DISABLED`, even "false", as disabled. */
export function withTelemetryEnvironment<T>(
  serviceName: string,
  register: () => T,
): T {
  const service = process.env['OTEL_SERVICE_NAME']
  const disabled = process.env['OTEL_SDK_DISABLED']
  process.env['OTEL_SERVICE_NAME'] = serviceName
  delete process.env['OTEL_SDK_DISABLED']
  try {
    return register()
  } finally {
    if (service === undefined) delete process.env['OTEL_SERVICE_NAME']
    else process.env['OTEL_SERVICE_NAME'] = service
    if (disabled === undefined) delete process.env['OTEL_SDK_DISABLED']
    else process.env['OTEL_SDK_DISABLED'] = disabled
  }
}
