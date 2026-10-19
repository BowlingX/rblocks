import type { HttpContentSource } from '#content/source.js'

/** Uncached draft reads with the site's draft token client. */
export function previewSource(
  endpoint: string,
  tokens: NonNullable<HttpContentSource['tokens']>,
) {
  return { endpoint, fetchInit: { cache: 'no-store' as const }, tokens }
}
