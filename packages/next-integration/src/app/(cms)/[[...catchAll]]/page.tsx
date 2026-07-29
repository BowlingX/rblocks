import { Suspense } from 'react'

import type { Metadata } from 'next'

import {
  StaticPageRenderer,
  collectStaticExternalData,
  createDocumentMetaResolver,
  fetchDocumentBySlug,
  pageCacheTag,
  secondsUntilNextWindowFlip,
  symbolCacheTag,
  variantCacheTag,
} from '@rblocks/core/cms/static'
import { cacheLife, cacheTag } from 'next/cache'
import { notFound } from 'next/navigation'

import { documentTypeRegistry } from '@/lib/cms/document-types'
import { componentRegistry } from '@/lib/cms/registry'
import { resolve } from '@/lib/cms/resolve'
import { getServiceToken } from '@/lib/service-token'

import { reportDegraded } from './degraded-policy'
import { DegradedRenderReport } from './degraded-report'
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
  const slug = `/${(t.catchAll ?? []).join('/')}`
  return resolvePageMetadata(slug)
}

async function PublishedPageContent({
  params,
}: {
  params: PageProps<'/[[...catchAll]]'>['params']
}) {
  'use cache'
  const t = await params
  const slug = `/${(t.catchAll ?? []).join('/')}`
  const resolved = await resolvePublishedPage(slug)
  if (resolved.kind === 'notfound') notFound()
  const external = collectStaticExternalData(
    resolved.data.staticDoc,
    componentRegistry,
    resolve,
  )
  return (
    <>
      <StaticPageRenderer
        document={resolved.data.staticDoc}
        registry={componentRegistry}
        resolve={resolve}
        external={external}
      />
      <DegradedRenderReport external={external} slug={slug} />
    </>
  )
}

type ResolvedPage =
  | { kind: 'notfound' }
  | {
      kind: 'found'
      data: NonNullable<Awaited<ReturnType<typeof fetchDocumentBySlug>>>
    }

async function resolvePublishedPage(slug: string): Promise<ResolvedPage> {
  'use cache'
  cacheTag(pageCacheTag(slug))

  let authToken: string
  try {
    authToken = await getServiceToken()
  } catch (err) {
    console.error('[blocks] failed to acquire service token for render:', err)
    cacheLife({ revalidate: 5 })
    return { kind: 'notfound' }
  }

  const fetched = await fetchDocumentBySlug(slug, {
    authToken,
    fetchInit: { next: { tags: [pageCacheTag(slug)] } },
  })
  if (!fetched) {
    cacheLife({ revalidate: 60 })
    return { kind: 'notfound' }
  }

  // FIXME: We can probably move that out to a helper function that can be called from the core package
  cacheTag(variantCacheTag(fetched.variant.rowId))

  for (const symbolId of fetched.inlinedSymbolIds) {
    cacheTag(symbolCacheTag(symbolId))
  }

  for (const ancestorSlug of fetched.breadcrumbSlugs) {
    cacheTag(pageCacheTag(ancestorSlug))
  }

  const seconds = secondsUntilNextWindowFlip(fetched.variant, new Date())
  if (seconds === null) cacheLife('max')
  else cacheLife({ revalidate: seconds })

  return { kind: 'found', data: fetched }
}
