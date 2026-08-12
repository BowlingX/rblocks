import type { Metadata } from 'next'

import {
  createDocumentMetaResolver,
  fetchDocumentBySlug,
  pageCacheTag,
} from '@rblocks/core/cms/static'
import { cacheTag } from 'next/cache'
import { notFound } from 'next/navigation'

import { documentTypeRegistry } from '@/lib/cms/document-types'
import { resolve } from '@/lib/cms/resolve'

import { reportDegraded } from './degraded-policy'
import { StaticDocumentBody } from './document-body'
import { resolvePublishedDocument } from './document-cache'
import { documentMetaToMetadata } from './metadata'

export async function PublishedPageBody({ slug }: { slug: string }) {
  'use cache'
  const resolved = await resolvePublishedPage(slug)
  if (resolved.kind === 'notfound') notFound()
  return (
    <StaticDocumentBody
      staticDoc={resolved.data.staticDoc}
      scope={`page "${slug}"`}
    />
  )
}

export async function publishedPageMetadata(slug: string): Promise<Metadata> {
  'use cache'
  cacheTag(pageCacheTag(slug))
  const resolved = await resolvePublishedPage(slug)
  if (resolved.kind === 'notfound') return {}
  const resolveDocumentMeta = createDocumentMetaResolver({
    registry: documentTypeRegistry,
    resolve,
    onFailures: (failures) =>
      reportDegraded(`document meta for "${slug}"`, failures),
  })
  return documentMetaToMetadata(
    await resolveDocumentMeta(resolved.data.metadata),
    resolved.data.variant.displayName,
  )
}

async function resolvePublishedPage(slug: string) {
  'use cache'
  cacheTag(pageCacheTag(slug))
  return await resolvePublishedDocument('page', (options) =>
    fetchDocumentBySlug(slug, {
      ...options,
      fetchInit: { next: { tags: [pageCacheTag(slug)] } },
    }),
  )
}
