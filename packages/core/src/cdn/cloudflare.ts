import type Cloudflare from 'cloudflare'

/** A Cloudflare API client that leaves retries to the caller. */
export async function cloudflareClient(apiToken: string): Promise<Cloudflare> {
  const { default: Sdk } = await import('cloudflare').catch((error) => {
    throw new Error(
      'BLOCKS_CDN=cloudflare needs the cloudflare package in the site dependencies',
      { cause: error },
    )
  })
  return new Sdk({ apiToken, maxRetries: 0 })
}
