/** Kept free of UI imports so servers can build preview links. */
export interface PreviewSearchInput {
  variantId: string | null
  live: boolean
  at: string | null
}

/** Inverse of the preview-path parsers, for links into a preview from outside the editor. */
export function buildPreviewSearch({
  variantId,
  live,
  at,
}: PreviewSearchInput) {
  const params = new URLSearchParams()
  if (variantId) params.set('v', variantId)
  if (live) params.set('source', 'live')
  if (at) params.set('at', at)
  const query = params.toString()
  return query ? `?${query}` : ''
}
