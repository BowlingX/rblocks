import type { ResolvedDocumentMeta } from '@rblocks/core/cms/static'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import {
  createDocumentMetaResolver,
  fetchDocumentBySlug,
  fetchSymbolBySlug,
  pageCacheTag,
} from '@rblocks/core/cms/static'
import { cacheTag } from 'next/cache'
import { notFound } from 'next/navigation'

import { appById } from '../apps.js'
import { reportDegraded } from './degraded.js'
import { StaticDocumentBody } from './document-body.js'
import {
  applyDocumentCacheLife,
  resolvePublishedDocument,
} from './document-cache.js'

async function cachedPage(slug: string) {
  'use cache'
  cacheTag(pageCacheTag(slug))
  return await resolvePublishedDocument('page', (options) =>
    fetchDocumentBySlug(slug, {
      ...options,
      fetchInit: { next: { tags: [pageCacheTag(slug)] } },
    }),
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
  applyDocumentCacheLife(resolved.life)
  if (resolved.kind === 'notfound') notFound()
  return (
    <StaticDocumentBody
      appId={appId}
      staticDoc={resolved.data.staticDoc}
      scope={`page "${slug}"`}
    />
  )
}

export interface CachedPageMeta {
  meta: ResolvedDocumentMeta<DocumentTypeRegistry> | undefined
  fallbackTitle: string | undefined
}

export async function cachedPageMeta(
  appId: string,
  slug: string,
): Promise<CachedPageMeta | null> {
  'use cache'
  cacheTag(pageCacheTag(slug))
  const resolved = await cachedPage(slug)
  applyDocumentCacheLife(resolved.life)
  if (resolved.kind === 'notfound') return null
  const { documentTypeRegistry, resolve } = appById(appId)
  const resolveDocumentMeta = createDocumentMetaResolver({
    registry: documentTypeRegistry,
    resolve,
    onFailures: (failures) =>
      reportDegraded(appId, `document meta for "${slug}"`, failures),
  })
  return {
    meta: await resolveDocumentMeta(resolved.data.metadata),
    fallbackTitle: resolved.data.variant.displayName,
  }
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
  const resolved = await resolvePublishedDocument('symbol', (options) =>
    fetchSymbolBySlug(slug, options),
  )
  applyDocumentCacheLife(resolved.life)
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
