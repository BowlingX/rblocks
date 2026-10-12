import {
  createDocumentMetaResolver,
  fetchDocumentBySlug,
  fetchSymbolBySlug,
  slugCacheTags,
  symbolSlugCacheTag,
} from '@rblocks/core/cms/static'
import { cacheTag } from 'next/cache'
import { notFound } from 'next/navigation'

import { appById } from '../apps.js'
import { reportDegraded } from './degraded.js'
import { StaticDocumentBody } from './document-body.js'
import { resolvePublishedDocument } from './document-cache.js'

async function cachedSymbol(slug: string) {
  'use cache'
  cacheTag(symbolSlugCacheTag(slug))
  return await resolvePublishedDocument('symbol', (options) =>
    fetchSymbolBySlug(slug, options),
  )
}

async function cachedPage(slug: string) {
  'use cache'
  cacheTag(...slugCacheTags(slug))
  return await resolvePublishedDocument('page', (options) =>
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
  const { documentTypeRegistry, resolve } = appById(appId)
  const resolveDocumentMeta = createDocumentMetaResolver({
    registry: documentTypeRegistry,
    resolve,
    onFailures: (failures) =>
      reportDegraded(appId, `document meta for "${slug}"`, failures),
  })
  return { meta: await resolveDocumentMeta(resolved.data.metadata) }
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
