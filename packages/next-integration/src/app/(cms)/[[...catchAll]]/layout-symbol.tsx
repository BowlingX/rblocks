import { fetchSymbolBySlug } from '@rblocks/core/cms/static'

import { StaticDocumentBody } from './document-body'
import { resolvePublishedDocument } from './document-cache'

export async function LayoutSymbol({
  slug,
  as: Region,
}: {
  slug: string
  as: 'header' | 'footer'
}) {
  'use cache'
  const resolved = await resolveLayoutSymbol(slug)
  if (resolved.kind === 'notfound') return null
  return (
    <Region>
      <StaticDocumentBody
        staticDoc={resolved.data.staticDoc}
        scope={`symbol "${slug}"`}
      />
    </Region>
  )
}

async function resolveLayoutSymbol(slug: string) {
  'use cache'
  return await resolvePublishedDocument('symbol', (authToken) =>
    fetchSymbolBySlug(slug, { authToken }),
  )
}
