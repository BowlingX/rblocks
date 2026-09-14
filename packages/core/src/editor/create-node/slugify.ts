/**
 * Convert a human-readable name into a URL-safe slug (RFC 3986).
 */
export function slugify(name: string | undefined | null) {
  if (!name) return ''
  const lowered = name.toLowerCase().normalize('NFKD')
  const stripped = lowered.replaceAll(/[̀-ͯ]/gu, '')
  const safe = stripped.replaceAll(/[^a-z0-9._~-]+/gu, '-')
  return safe.replaceAll(/^[-._~]+|[-._~]+$/gu, '')
}

/** `slugify`, or a short random slug when the name has no URL-safe characters (e.g. "!!!" or "日本語"). */
export function slugifyOrRandom(name: string | undefined | null) {
  return slugify(name) || crypto.randomUUID().slice(0, 8)
}
