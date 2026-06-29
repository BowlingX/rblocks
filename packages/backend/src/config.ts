import { parseEnv } from '@henriquecarv/znv'
import { z } from 'zod'

export const config = parseEnv(process.env, {
  TRUSTED_ORIGINS: z.array(z.string()),
  DATABASE_URL: z.string(),
  OWNER_DATABASE_URL: z.string(),
  REDIS_URL: z.string().optional(),
  GRAPHILE_ENV: z.enum(['development', 'production']).default('production'),
  DB_ROLE_USER: z.string(),
  DB_ROLE_ANON: z.string(),
  AUTH_ISSUER: z.string(),
  AUTH_AUDIENCE: z.string(),
  PUBLISH_HISTORY_KEEP_RECENT: z.coerce.number().int().positive().default(20),
  PUBLISH_HISTORY_KEEP_MONTHLY_FOR_DAYS: z.coerce
    .number()
    .int()
    .positive()
    .default(365),
  APP_NAME: z.string().default('Blocks'),
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  SMTP_SECURE: z.boolean().default(false),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  EMAIL_FROM: z.string().default('Blocks <no-reply@localhost>'),
  PASSKEY_RP_ID: z.string().optional(),
  PASSKEY_ORIGINS: z.array(z.string()).optional(),
})
