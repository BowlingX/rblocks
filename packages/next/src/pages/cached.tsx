import {
  fetchDocumentBySlug,
  resolveDocumentMeta,
  fetchSymbolBySlug,
} from '@rblocks/core/cms/static'
import { notFound } from 'next/navigation'

import { appById } from '#apps.js'
import { propsConfigOf } from '#content/read.js'
import { StaticDocumentBody } from '#pages/document-body.jsx'
import { resolvePublishedDocument } from '#pages/document-cache.js'

async function cachedSymbol(slug: string) {
  'use cache'
  return await resolvePublishedDocument('symbol', slug, (options) =>
    fetchSymbolBySlug(slug, options),
  )
}

async function cachedPage(slug: string) {
  'use cache'
  return await resolvePublishedDocument('page', slug, (options) =>
    fetchDocumentBySlug(slug, options),
  )
}

export async function CachedPageBody({
  appId,
  slug,
}: {
  appId: string
  slug: string
}) {
  'use cache'
  const resolved = await cachedPage(slug)
  if (resolved.kind === 'notfound') notFound()
  return (
    <StaticDocumentBody
      appId={appId}
      staticDoc={resolved.data.staticDoc}
      scope={`page "${slug}"`}
    />
  )
}

export async function cachedPageMeta(appId: string, slug: string) {
  'use cache'
  const resolved = await cachedPage(slug)
  if (resolved.kind === 'notfound') return null
  const meta = await resolveDocumentMeta(
    appById(appId).documentTypeRegistry,
    resolved.data.metadata,
    `page "${slug}"`,
    propsConfigOf(appId, `document meta for "${slug}"`),
  )
  return { meta }
}

export async function CachedSymbol({
  appId,
  slug,
  as: Region,
}: {
  appId: string
  slug: string
  as: keyof React.JSX.IntrinsicElements
}) {
  'use cache'
  const resolved = await cachedSymbol(slug)
  if (resolved.kind === 'notfound') return null
  return (
    <Region>
      <StaticDocumentBody
        appId={appId}
        staticDoc={resolved.data.staticDoc}
        scope={`symbol "${slug}"`}
      />
    </Region>
  )
}
