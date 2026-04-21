import { parseEnv } from '@henriquecarv/znv'
import { z } from 'zod'

export const config = parseEnv(process.env, {
  TRUSTED_ORIGINS: z.array(z.string()),
  DATABASE_URL: z.string(),
  OWNER_DATABASE_URL: z.string(),
  GRAPHILE_ENV: z.enum(['development', 'production']).default('production'),
  DB_ROLE_USER: z.string(),
  DB_ROLE_ANON: z.string(),
})
