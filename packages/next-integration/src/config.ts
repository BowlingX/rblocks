import { parseEnv } from '@henriquecarv/znv'
import { PHASE_PRODUCTION_BUILD } from 'next/constants'
import { z } from 'zod'

// `next build` also runs with NODE_ENV=production; only a serving process must bring its own secrets.
const productionRuntime =
  process.env.NODE_ENV === 'production' &&
  process.env['NEXT_PHASE'] !== PHASE_PRODUCTION_BUILD

function secret(placeholder: string) {
  const schema = z.string().min(16)
  return productionRuntime ? schema : schema.default(placeholder)
}

export const serverConfig = parseEnv(process.env, {
  BLOCKS_GRAPHQL_URL: z.url().default('http://localhost:9005/api/graphql'),
  BLOCKS_BASE_URL: z.url().default('http://localhost:9005'),
  BLOCKS_COLLAB_URL: z
    .string()
    .default('ws://localhost:9005/api/collaboration'),
  /** Base URL of the better-auth server, e.g. `http://localhost:9005/api/auth`. */
  BLOCKS_AUTH_URL: z.url().default('http://localhost:9005/api/auth'),
  BLOCKS_OAUTH_CLIENT_ID: z.string().min(1).default('test'),
  BLOCKS_OAUTH_CLIENT_SECRET: z.string().min(1).default('test'),
  /** Expected `iss` claim on access tokens, e.g. `http://localhost:9005/api/auth`. */
  BLOCKS_AUTH_ISSUER: z.url().default('http://localhost:9005/api/auth'),
  /**
   * Canonical public URL of the MCP endpoint. Clients send it as the RFC 8707
   * `resource` parameter, so it must be listed in the auth server's
   * `MCP_RESOURCES` verbatim.
   */
  BLOCKS_MCP_RESOURCE: z.url().default('http://localhost:3000/api/mcp'),
  /** Self URL, used for cache invalidation routes. */
  BLOCKS_SELF_URL: z.url().default('http://localhost:3000'),
  /** Public URL of the MCP Apps preview page; defaults to `BLOCKS_SELF_URL` + `/mcp-app`. */
  BLOCKS_MCP_APP_URL: z.url().optional(),
  /** Signs the nonces the preview page verifies; at least 16 characters, required in production. */
  BLOCKS_MCP_APP_SECRET: secret('thisisnotsuchagoodsecretreplaceme'),
  /**
   * Shared secret guarding the internal `/api/revalidate` route — must match
   * the value the instrumentation sends as `Authorization: Bearer …`.
   */
  BLOCKS_REVALIDATE_SECRET: secret('thisisnotsuchagoodsecretplacereplaceme'),
})
