import { Suspense } from 'react'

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
import { slugPathFromSegments } from '@/lib/cms/routing'

import { reportDegraded } from './degraded-policy'
import { StaticDocumentBody } from './document-body'
import { resolvePublishedDocument } from './document-cache'
import { documentMetaToMetadata } from './metadata'

export default function PublicPage({ params }: PageProps<'/[[...catchAll]]'>) {
  return (
    <Suspense fallback={null}>
      <PublishedPageContent params={params} />
    </Suspense>
  )
}

async function resolvePageMetadata(slug: string): Promise<Metadata> {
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

export async function generateMetadata({
  params,
}: PageProps<'/[[...catchAll]]'>): Promise<Metadata> {
  const t = await params
  const slug = slugPathFromSegments(t.catchAll)
  return resolvePageMetadata(slug)
}

async function PublishedPageContent({
  params,
}: {
  params: PageProps<'/[[...catchAll]]'>['params']
}) {
  'use cache'
  const t = await params
  const slug = slugPathFromSegments(t.catchAll)
  const resolved = await resolvePublishedPage(slug)
  if (resolved.kind === 'notfound') notFound()
  return (
    <StaticDocumentBody
      staticDoc={resolved.data.staticDoc}
      scope={`page "${slug}"`}
    />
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
