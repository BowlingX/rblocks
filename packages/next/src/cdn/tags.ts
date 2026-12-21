const MAX_TAGS = 1000
const MAX_TAG_LENGTH = 1024
const MAX_HEADER_LENGTH = 16_384

/** A Next.js cache tag of `site` as Cloudflare accepts it: printable ASCII without commas or spaces, prefixed with the site's host. */
export const encodeCacheTag = (site: string, tag: string) =>
  `${site}/${encodeURIComponent(tag)}`

export const fitsCacheTag = (encoded: string) =>
  encoded.length <= MAX_TAG_LENGTH

/** The `Cache-Tag` value for Next.js's comma-separated tags, or undefined when Cloudflare would not keep all of them. */
export function cacheTagHeader(site: string, nextTags: string) {
  const tags = nextTags.split(',').map((tag) => encodeCacheTag(site, tag))
  const value = tags.join(',')
  const fits =
    tags.length <= MAX_TAGS &&
    value.length <= MAX_HEADER_LENGTH &&
    tags.every((tag) => fitsCacheTag(tag))
  return fits ? value : undefined
}
