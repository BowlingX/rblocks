import 'server-only'
import { parseEnv as parseEnvWith, type Schemas } from '@henriquecarv/znv'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'
import * as z from 'zod'

export function isProductionBuild() {
  return process.env['NEXT_PHASE'] === PHASE_PRODUCTION_BUILD
}

function secret(placeholder: string) {
  const schema = z.string().min(16)
  const productionRuntime =
    process.env.NODE_ENV === 'production' && !isProductionBuild()
  return productionRuntime ? schema : schema.default(placeholder)
}

export const envSchema = {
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
  BLOCKS_MCP_APP_SECRET: secret('thisisnotsuchagoodsecretreplaceme'),
  BLOCKS_REVALIDATE_SECRET: secret('thisisnotsuchagoodsecretplacereplaceme'),
  BLOCKS_EDITOR_SW: z.enum(['off', 'on', 'production']).default('off'),
  BLOCKS_SCHEMA_SYNC: z.enum(['off', 'on']).default('on'),
} satisfies Schemas

export function parseEnv(
  source: Record<string, string | undefined> = process.env,
) {
  return parseEnvWith(source, envSchema)
}

export type Env = ReturnType<typeof parseEnv>
