import { parseEnv, type Schemas } from 'znv'
import * as z from 'zod'

const siteSchema = {
  BLOCKS_SELF_URL: z.url().default('http://localhost:3000'),
} satisfies Schemas

const cdnEnvSchema = {
  ...siteSchema,
  BLOCKS_CDN: z.enum(['off', 'cloudflare']).default('off'),
  BLOCKS_CLOUDFLARE_ZONE_ID: z.string().min(1).optional(),
  BLOCKS_CLOUDFLARE_API_TOKEN: z.string().min(1).optional(),
  BLOCKS_CLOUDFLARE_PLAN: z
    .enum(['free', 'pro', 'business', 'enterprise'])
    .default('free'),
} satisfies Schemas

type CdnEnv = ReturnType<typeof parseEnv<typeof cdnEnvSchema>>

const withoutEmpty = (env: Record<string, string | undefined>) =>
  Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''))

export interface CloudflareZone {
  zoneId: string
  apiToken: string
  /** The site's host, which scopes its cache tags: a purge reaches every site in the zone that sends the tag. */
  site: string
  /** The tag every response of the site carries, so that purging it clears the whole site. */
  siteTag: string
  /** The account's plan, which sets how fast Cloudflare accepts purges. Defaults to `free`. */
  plan?: CdnEnv['BLOCKS_CLOUDFLARE_PLAN']
}

/** The site's host from `BLOCKS_SELF_URL`, which keeps apart the cache state of sites sharing a zone or a Redis. */
export const siteHost = (
  env: Record<string, string | undefined> = process.env,
) => new URL(parseEnv(withoutEmpty(env), siteSchema).BLOCKS_SELF_URL).hostname

/** The Cloudflare zone in front of the site whose every response carries `siteTag`, or undefined when `BLOCKS_CDN` is off. Throws when `BLOCKS_CDN=cloudflare` lacks the zone id or the purge token. */
export function cloudflareZone(
  siteTag: string,
  env: CdnEnv = parseEnv(withoutEmpty(process.env), cdnEnvSchema),
): CloudflareZone | undefined {
  if (env.BLOCKS_CDN === 'off') return undefined
  const zoneId = env.BLOCKS_CLOUDFLARE_ZONE_ID
  const apiToken = env.BLOCKS_CLOUDFLARE_API_TOKEN
  if (!zoneId || !apiToken) {
    throw new Error(
      'BLOCKS_CDN=cloudflare needs BLOCKS_CLOUDFLARE_ZONE_ID and BLOCKS_CLOUDFLARE_API_TOKEN',
    )
  }
  return {
    zoneId,
    apiToken,
    site: new URL(env.BLOCKS_SELF_URL).hostname,
    siteTag,
    plan: env.BLOCKS_CLOUDFLARE_PLAN,
  }
}
