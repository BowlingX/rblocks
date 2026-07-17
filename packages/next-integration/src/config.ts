import { parseEnv } from '@henriquecarv/znv'
import { z } from 'zod'

export const serverConfig = parseEnv(process.env, {
  BLOCKS_GRAPHQL_URL: z.url().default('http://localhost:9005/api/graphql'),
  BLOCKS_BASE_URL: z.url().default('http://localhost:9005'),
  /** Base URL of the better-auth server, e.g. `http://localhost:9005/api/auth`. */
  BLOCKS_AUTH_URL: z.url().default('http://localhost:9005/api/auth'),
  BLOCKS_OAUTH_CLIENT_ID: z.string().min(1).default('test'),
  BLOCKS_OAUTH_CLIENT_SECRET: z.string().min(1).default('test'),
  /**
   * Self URL (used for cache invalidation routes for example)
   */
  BLOCKS_SELF_URL: z.url().default('http://localhost:3000'),
  /**
   * Shared secret guarding the internal `/api/revalidate` route — must match
   * the value the instrumentation sends as `Authorization: Bearer …`.
   */
  BLOCKS_REVALIDATE_SECRET: z
    .string()
    .min(16)
    .default('thisisnotsuchagoodsecretplacereplaceme'),
})
