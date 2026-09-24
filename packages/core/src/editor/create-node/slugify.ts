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
