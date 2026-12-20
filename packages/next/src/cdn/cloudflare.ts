import type Cloudflare from 'cloudflare'

async function loadSdk() {
  try {
    const { default: Sdk } = await import('cloudflare')
    return Sdk
  } catch (error) {
    throw new Error(
      'BLOCKS_CDN=cloudflare needs the cloudflare package in the site dependencies',
      { cause: error },
    )
  }
}

/** A Cloudflare API client that leaves retries to the caller. The SDK is an optional peer dependency, which the `cloudflare` feature adds to a site. */
export async function cloudflareClient(apiToken: string): Promise<Cloudflare> {
  const Sdk = await loadSdk()
  return new Sdk({ apiToken, maxRetries: 0 })
}
