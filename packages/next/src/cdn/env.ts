import { parseEnv, type Schemas } from 'znv'
import * as z from 'zod'

export const cdnEnvSchema = {
  BLOCKS_CDN: z.enum(['off', 'cloudflare']).default('off'),
  BLOCKS_CLOUDFLARE_ZONE_ID: z.string().min(1).optional(),
  BLOCKS_CLOUDFLARE_API_TOKEN: z.string().min(1).optional(),
} satisfies Schemas

type CdnEnv = ReturnType<typeof parseEnv<typeof cdnEnvSchema>>

const withoutEmpty = (env: NodeJS.ProcessEnv) =>
  Object.fromEntries(Object.entries(env).filter(([, value]) => value !== ''))

export interface CloudflareZone {
  zoneId: string
  apiToken: string
}

/** The Cloudflare zone in front of the site, or undefined when `BLOCKS_CDN` is off. Throws when `BLOCKS_CDN=cloudflare` lacks the zone id or the purge token. */
export function cloudflareZone(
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
  return { zoneId, apiToken }
}
