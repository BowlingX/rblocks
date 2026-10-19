const RELATIVE_BASE = 'http://relative.invalid'

/** The path, query and fragment of `url`. */
export const relativeHref = (url: Pick<URL, 'pathname' | 'search' | 'hash'>) =>
  `${url.pathname}${url.search}${url.hash}`

/** Sets the non-empty entries of `query` on `url`, replacing params of the same name. */
export function withQuery(
  url: string,
  query: Record<string, string | undefined>,
) {
  const entries = Object.entries(query).filter(
    (entry): entry is [string, string] => Boolean(entry[1]),
  )
  const parsed = URL.parse(url, RELATIVE_BASE)
  if (!parsed || entries.length === 0) return url
  for (const [key, value] of entries) parsed.searchParams.set(key, value)
  return URL.canParse(url) ? parsed.toString() : relativeHref(parsed)
}
