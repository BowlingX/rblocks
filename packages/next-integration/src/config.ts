import { parseEnv } from '@henriquecarv/znv'
import { z } from 'zod'

export const serverConfig = parseEnv(process.env, {
  BLOCKS_GRAPHQL_URL: z.url(),
  /** Base URL of the better-auth server, e.g. `http://localhost:9005/api/auth`. */
  BLOCKS_AUTH_URL: z.url(),
  BLOCKS_OAUTH_CLIENT_ID: z.string().min(1),
  BLOCKS_OAUTH_CLIENT_SECRET: z.string().min(1),
  /**
   * Self URL (used for cache invalidation routes for example)
   */
  BLOCKS_SELF_URL: z.url(),
  /**
   * Shared secret guarding the internal `/api/revalidate` route — must match
   * the value the instrumentation sends as `Authorization: Bearer …`.
   */
  BLOCKS_REVALIDATE_SECRET: z.string().min(16),
})
